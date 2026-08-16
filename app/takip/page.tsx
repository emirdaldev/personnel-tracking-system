
'use client';

import { auth, db } from '@/lib/firebase/client';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { collection, onSnapshot, query, orderBy, where, doc, getDoc, updateDoc, deleteDoc } from 'firebase/firestore'; 
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { 
  Search, Download, MapPin, Activity, Store, Calendar, 
  CheckCircle2, Trash2, LogOut, QrCode, ShieldAlert, 
  ListChecks, Building2, UserX, Phone, MessageCircle, 
  ArrowRight, LockKeyhole, Hexagon 
} from 'lucide-react';

const TURKISH_CITIES = [
  "Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Aksaray", "Amasya", "Ankara", "Antalya", "Ardahan", "Artvin", 
  "Aydın", "Balıkesir", "Bartın", "Batman", "Bayburt", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", 
  "Bursa", "Çanakkale", "Çankırı", "Çorum", "Denizli", "Diyarbakır", "Düzce", "Edirne", "Elazığ", "Erzincan", 
  "Erzurum", "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane", "Hakkari", "Hatay", "Iğdır", "Isparta", "İstanbul", 
  "İzmir", "Kahramanmaraş", "Karabük", "Karaman", "Kars", "Kastamonu", "Kayseri", "Kırıkkale", "Kırklareli", "Kırşehir", 
  "Kilis", "Kocaeli", "Konya", "Kütahya", "Malatya", "Manisa", "Mardin", "Mersin", "Muğla", "Muş", 
  "Nevşehir", "Niğde", "Ordu", "Osmaniye", "Rize", "Sakarya", "Samsun", "Siirt", "Sinop", "Sivas", 
  "Şanlıurfa", "Şırnak", "Tekirdağ", "Tokat", "Trabzon", "Tunceli", "Uşak", "Van", "Yalova", "Yozgat", "Zonguldak"
];

type AttendanceRecord = { id: string; name: string; phone?: string; city: string; magaza: string; dateStr: string; checkInTime: string; checkOutTime?: string; status: string; opId?: string; };
type Task = { id: string; city: string; magaza: string; createdBy: string; dateStr: string; isActive: boolean; timestamp: any; };
type BlacklistPerson = { id: string; name: string; phone?: string; reason: string; addedBy: string; dateStr: string; };

export default function TakipPaneli() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<'izleme' | 'qr' | 'gorevler' | 'blacklist'>('izleme');

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [blacklist, setBlacklist] = useState<BlacklistPerson[]>([]);
  const [userOpId, setUserOpId] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStore, setFilterStore] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [city, setCity] = useState('');
  const [magaza, setMagaza] = useState(''); 
  const [qrValue, setQrValue] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  const [blackName, setBlackName] = useState('');
  const [blackPhone, setBlackPhone] = useState(''); 
  const [blackReason, setBlackReason] = useState('');

  const handleLogout = async () => {
    try {
      await signOut(auth);
      await fetch('/api/logout', { method: 'POST' });
      router.push('/');
    } catch (error) {
      console.error('Çıkış hatası:', error);
    }
  };

  useEffect(() => {
    setBaseUrl(window.location.origin.replace(/\/$/, ""));
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUserEmail(user.email);
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) setUserOpId(userDoc.data().opId || null);
      } else {
        router.push('/'); 
      }
    });
    return () => unsubscribeAuth();
  }, [router]);

  useEffect(() => {
    const qSaha = userOpId 
      ? query(collection(db, "attendance"), where("opId", "==", userOpId), orderBy("serverTimestamp", "desc"))
      : query(collection(db, "attendance"), orderBy("serverTimestamp", "desc"));
    
    const unSaha = onSnapshot(qSaha, (snap) => setRecords(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as AttendanceRecord[]));

    const qTasks = query(collection(db, "qr_tasks"), orderBy("timestamp", "desc"));
    const unTasks = onSnapshot(qTasks, (snap) => setTasks(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Task[]));

    const qBlack = query(collection(db, "blacklist"), orderBy("dateStr", "desc"));
    const unBlack = onSnapshot(qBlack, (snap) => setBlacklist(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as BlacklistPerson[]));

    setLoading(false);
    return () => { unSaha(); unTasks(); unBlack(); };
  }, [userOpId]);

  const handleGenerateQR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!city || !magaza) return;
    setIsGenerating(true);
    try {
      const res = await fetch('/api/ik', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_qr', city, magaza: magaza.trim(), createdBy: currentUserEmail })
      });
      const data = await res.json();
      if (!res.ok) throw new Error("API Hatası");

      const encodedCity = encodeURIComponent(city);
      const encodedMagaza = encodeURIComponent(magaza.trim());
      const targetLink = `${baseUrl}/sayman?opId=${data.id}&sehir=${encodedCity}&magaza=${encodedMagaza}`;
      setQrValue(targetLink);
      alert("Görev Başarıyla Oluşturuldu!");
    } catch (error) {
      alert("Hata! Görev oluşturulamadı.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFinishTask = async (taskId: string, taskCity: string, taskMagaza: string) => {
    const isConfirmed = window.confirm(`DİKKAT: ${taskCity} - ${taskMagaza} operasyonunu BİTİRMEK istediğinize emin misiniz? Bu işlem geri alınamaz ve QR kod tamamen kilitlenir.`);
    if (!isConfirmed) return;

    try {
      await updateDoc(doc(db, "qr_tasks", taskId), { isActive: false });
      alert("Görev başarıyla kilitlendi! Artık bu mağazadan yeni personel girişi yapılamaz.");
    } catch (error: any) {
      console.error("Görev Kilitleme Hatası:", error);
      alert(`HATA: Görev kilitlenemedi.\nDetay: ${error.message}`);
    }
  };

  const handleDeleteTask = async (taskId: string, taskCity: string, taskMagaza: string) => {
    const isConfirmed = window.confirm(`DİKKAT: ${taskCity} - ${taskMagaza} operasyonunu sistemden TAMAMEN SİLMEK istediğinize emin misiniz? Bu işlem geri alınamaz!`);
    if (!isConfirmed) return;

    try {
      await deleteDoc(doc(db, "qr_tasks", taskId));
      alert("Görev başarıyla silindi!");
    } catch (error: any) {
      console.error("Görev Silme Hatası:", error);
      alert(`HATA: Görev silinemedi.\nDetay: ${error.message}`);
    }
  };

  const handleAddBlacklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blackName || !blackPhone || !blackReason) return; 
    try {
      await fetch('/api/ik', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_blacklist', name: blackName.trim(), phone: blackPhone.trim(), reason: blackReason.trim(), addedBy: currentUserEmail })
      });
      setBlackName(''); setBlackPhone(''); setBlackReason('');
      alert(`${blackName} kara listeye eklendi.`);
    } catch (error) { alert("Kara listeye eklenemedi!"); }
  };

  const handleDeleteBlacklist = async (id: string, name: string) => {
    if (!window.confirm(`${name} adlı personeli listeden çıkarmak istediğinize emin misiniz?`)) return;
    try {
      await deleteDoc(doc(db, "blacklist", id));
    } catch (error: any) {
      console.error("Kara Liste Silme Hatası:", error);
      alert("Personel silinirken hata oluştu.");
    }
  };

  const handleDeleteRecord = async (id: string, name: string) => {
    if (!window.confirm(`DİKKAT: ${name} adlı personelin saha kaydı tamamen silinecek. Emin misiniz?`)) return;
    await fetch('/api/attendance', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ docId: id }) });
  };

  const downloadQR = () => {
    const canvas = document.getElementById("qr-canvas") as HTMLCanvasElement;
    if (canvas) {
      const pngUrl = canvas.toDataURL("image/png").replace("image/png", "image/octet-stream");
      const downloadLink = document.createElement("a");
      downloadLink.href = pngUrl;
      downloadLink.download = `Sistem_QR_${city}_${magaza.replace(/\s+/g, '_')}.png`;
      document.body.appendChild(downloadLink); downloadLink.click(); document.body.removeChild(downloadLink);
    }
  };

  const sendWhatsApp = () => {
    downloadQR();
    const message = `🏢 *Saha Operasyon Bildirimi*\n\n📍 *Şehir:* ${city}\n🏬 *Mağaza:* ${magaza}\n\n📌 *Not:* Personellerin sisteme girişi için lütfen cihazınıza inen QR kod görselini bu mesaja ekleyerek ilgili mağazaya gönderiniz.`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`, '_blank');
  };

  const filteredRecords = records.filter(r => {
    const matchesName = (r.name || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStore = (r.magaza || '').toLowerCase().includes(filterStore.toLowerCase());
    const matchesCity = filterCity ? r.city === filterCity : true;
    let matchesDate = true;
    if (startDate && endDate) matchesDate = r.dateStr >= startDate && r.dateStr <= endDate;
    else if (startDate) matchesDate = r.dateStr >= startDate;
    else if (endDate) matchesDate = r.dateStr <= endDate;
    return matchesName && matchesStore && matchesCity && matchesDate;
  });

  const exportToExcel = async () => {
    if(filteredRecords.length === 0) { 
      alert("Excel'e aktarılacak kayıt bulunmuyor!"); 
      return; 
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Saha Raporu');

    worksheet.columns = [
      { header: 'TARİH', key: 'tarih', width: 12 },
      { header: 'FİRMA', key: 'firma', width: 25 },
      { header: 'VARDİYA', key: 'vardiya', width: 12 },
      { header: 'ŞEHİR', key: 'sehir', width: 15 },
      { header: 'LOKASYON', key: 'lokasyon', width: 15 }, 
      { header: 'PERSONEL', key: 'personel', width: 20 },
      { header: 'TELEFON', key: 'telefon', width: 16 },
      { header: 'EK ÜCRET AÇIKLAMA', key: 'ekUcret', width: 22 },
      { header: 'HAKEDİŞ', key: 'hakedis', width: 8 },
      { header: 'YEMEK', key: 'yemek', width: 8 },
      { header: 'YOL', key: 'yol', width: 8 },
      { header: 'ULAŞIM', key: 'ulasim', width: 8 },
      { header: 'BÖLGECİ', key: 'bolgeci', width: 8 },
      { header: 'MASRAF', key: 'masraf', width: 8 },
      { header: 'TOPLAM', key: 'toplam', width: 8 }
    ];

    const headerRow = worksheet.getRow(1);
    headerRow.height = 80;

    headerRow.eachCell((cell, colNumber) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFC55A11' }
      };
      cell.font = { bold: true, color: { argb: 'FF000000' } };
      cell.border = {
        top: { style: 'thin' }, left: { style: 'thin' },
        bottom: { style: 'thin' }, right: { style: 'thin' }
      };

      if (colNumber >= 9) {
        cell.alignment = { vertical: 'middle', horizontal: 'center', textRotation: 90 };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      }
    });

    worksheet.autoFilter = 'A1:O1';

    filteredRecords.forEach((r) => {
      const row = worksheet.addRow({
        tarih: r.dateStr,
        firma: r.magaza,
        vardiya: '',
        sehir: r.city,
        lokasyon: '',
        personel: r.name,
        telefon: r.phone || '',
        ekUcret: '',
        hakedis: '',
        yemek: '',
        yol: '',
        ulasim: '',
        bolgeci: '',
        masraf: '',
        toplam: ''
      });

      row.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin' }, left: { style: 'thin' },
          bottom: { style: 'thin' }, right: { style: 'thin' }
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    let fileNameDate = (startDate && endDate) ? `${startDate}_ile_${endDate}` : 'Tum_Zamanlar';
    saveAs(blob, `Saha_Raporu_${fileNameDate}.xlsx`);
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-50 text-[#000080] font-black text-2xl animate-pulse uppercase tracking-widest">SİSTEM YÜKLENİYOR...</div>;

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-10 font-sans">
      
      <div className="flex flex-col md:flex-row justify-between items-center mb-10 gap-6">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center shadow-xl border border-slate-100">
            <Hexagon size={32} className="text-[#000080]" strokeWidth={1.5} />
          </div>
          <div>
            <h1 className="text-3xl font-black text-[#000080] uppercase tracking-tighter">YÖNETİM MERKEZİ</h1>
            <p className="text-xs font-bold text-slate-400 tracking-[0.2em] uppercase">Saha & Operasyon Yönetimi</p>
          </div>
        </div>
        <button onClick={handleLogout} className="flex items-center justify-center gap-2 bg-red-50 text-red-600 border-2 border-red-100 px-6 py-3 rounded-2xl font-black hover:bg-red-600 hover:text-white transition shadow-xl uppercase text-xs tracking-widest">
          <LogOut size={18} /> Çıkış Yap
        </button>
      </div>

      <div className="flex flex-wrap justify-center gap-4 mb-10 w-full bg-white p-2 rounded-2xl shadow-lg shadow-sky-100/50 border border-slate-100">
        <button onClick={() => setActiveTab('izleme')} className={`flex-1 py-4 px-6 rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-all ${activeTab === 'izleme' ? 'bg-[#000080] text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}>
          <Activity size={18} /> Saha İzleme
        </button>
        <button onClick={() => setActiveTab('qr')} className={`flex-1 py-4 px-6 rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-all ${activeTab === 'qr' ? 'bg-sky-500 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}>
          <QrCode size={18} /> Yeni Görev (QR)
        </button>
        <button onClick={() => setActiveTab('gorevler')} className={`flex-1 py-4 px-6 rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-all ${activeTab === 'gorevler' ? 'bg-emerald-500 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}>
          <ListChecks size={18} /> Operasyon Yönetimi
        </button>
        <button onClick={() => setActiveTab('blacklist')} className={`flex-1 py-4 px-6 rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-all ${activeTab === 'blacklist' ? 'bg-red-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}>
          <ShieldAlert size={18} /> Kara Liste
        </button>
      </div>

      <div className="w-full">
        
        {activeTab === 'izleme' && (
          <div className="animate-in fade-in slide-in-from-bottom-4">
            <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
              <div className="flex gap-4">
                <div className="bg-white px-6 py-3 rounded-2xl shadow-md border border-slate-100 flex items-center gap-3"><Activity className="text-sky-500"/><div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sahada Aktif</p><p className="text-xl font-black text-[#000080]">{filteredRecords.filter(r => !r.checkOutTime).length}</p></div></div>
                <div className="bg-white px-6 py-3 rounded-2xl shadow-md border border-slate-100 flex items-center gap-3"><CheckCircle2 className="text-green-500"/><div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Bitenler</p><p className="text-xl font-black text-[#000080]">{filteredRecords.filter(r => r.checkOutTime).length}</p></div></div>
              </div>
              <button onClick={exportToExcel} className="bg-green-600 text-white px-8 py-4 rounded-2xl font-black hover:bg-green-700 transition shadow-xl shadow-green-600/20 uppercase text-xs tracking-widest flex items-center gap-2"><Download size={18} /> Excel İndir</button>
            </div>

            <div className="bg-white p-4 rounded-[2rem] shadow-xl border border-slate-100 mb-6 flex flex-wrap gap-4">
              <select className="flex-1 min-w-[150px] p-4 bg-slate-50 rounded-xl outline-none font-bold text-slate-700 cursor-pointer" value={filterCity} onChange={e => setFilterCity(e.target.value)}><option value="">Tüm Şehirler</option>{TURKISH_CITIES.map((c, i) => <option key={i} value={c}>{c}</option>)}</select>
              <input type="text" placeholder="Mağaza Ara..." className="flex-1 min-w-[150px] p-4 bg-slate-50 rounded-xl outline-none font-bold" value={filterStore} onChange={e => setFilterStore(e.target.value)} />
              <input type="text" placeholder="Personel Ara..." className="flex-1 min-w-[150px] p-4 bg-slate-50 rounded-xl outline-none font-bold" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              <input type="date" className="flex-1 min-w-[130px] p-4 bg-slate-50 rounded-xl outline-none font-bold text-slate-600 text-xs" value={startDate} onChange={e => setStartDate(e.target.value)} />
              <input type="date" className="flex-1 min-w-[130px] p-4 bg-slate-50 rounded-xl outline-none font-bold text-slate-600 text-xs" value={endDate} onChange={e => setEndDate(e.target.value)} />
            </div>

            <div className="bg-white rounded-[2.5rem] shadow-2xl border border-slate-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 text-[#000080] uppercase text-[10px] tracking-[0.2em] border-b border-slate-200">
                      <th className="p-6 font-black pl-8">Personel</th><th className="p-6 font-black">Şehir / Mağaza</th><th className="p-6 font-black">Giriş / Çıkış</th><th className="p-6 font-black">Durum</th><th className="p-6 font-black text-center">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecords.map((r) => (
                      <tr key={r.id} className="hover:bg-sky-50/50 transition group">
                        <td className="p-6 font-black text-slate-700 uppercase pl-8">{r.name}</td>
                        <td className="p-6 font-bold"><div className="text-sky-600 text-[10px] uppercase tracking-widest">{r.city}</div><div className="text-slate-500 text-sm">{r.magaza}</div></td>
                        <td className="p-6 text-sm"><div className="text-green-600 font-black">↑ {r.checkInTime}</div><div className="text-red-500 font-black">↓ {r.checkOutTime || '--:--'}</div></td>
                        <td className="p-6">{!r.checkOutTime ? <span className="px-4 py-2 rounded-full font-black text-[10px] uppercase bg-sky-100 text-sky-600 animate-pulse">SAHADA AKTİF</span> : <span className="px-4 py-2 rounded-full font-black text-[10px] uppercase bg-slate-100 text-slate-600">BİTİRDİ</span>}</td>
                        <td className="p-6 text-center"><button onClick={() => handleDeleteRecord(r.id, r.name)} className="text-slate-300 hover:text-red-500 hover:bg-red-50 p-2 rounded-xl transition opacity-50 group-hover:opacity-100"><Trash2 size={20} /></button></td>
                      </tr>
                    ))}
                    {filteredRecords.length === 0 && <tr><td colSpan={5} className="p-8 text-center font-bold text-slate-400 tracking-widest uppercase">Kayıt Bulunamadı</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'qr' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in slide-in-from-bottom-4">
            <div className="bg-white rounded-[2.5rem] p-10 shadow-xl border border-sky-50">
              <h2 className="text-xl font-black text-sky-500 mb-6 uppercase flex items-center gap-2"><QrCode /> Yeni Operasyon Başlat</h2>
              <form onSubmit={handleGenerateQR} className="space-y-6">
                <div>
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 pl-2">Görev Şehri</label>
                  <select required className="w-full p-4 bg-slate-50 rounded-2xl outline-none border-2 border-transparent focus:border-sky-300 font-bold text-slate-700 cursor-pointer" value={city} onChange={(e) => setCity(e.target.value)}><option value="" disabled>Şehir Seçiniz...</option>{TURKISH_CITIES.map((c, i) => <option key={i} value={c}>{c}</option>)}</select>
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 pl-2">Mağaza / Depo Adı</label>
                  <input type="text" maxLength={100} required className="w-full p-4 bg-slate-50 rounded-2xl outline-none border-2 border-transparent focus:border-sky-300 font-bold text-slate-700" placeholder="Örn: Cevahir AVM Şube" value={magaza} onChange={(e) => setMagaza(e.target.value)} />
                </div>
                <button type="submit" disabled={isGenerating} className="w-full bg-sky-500 text-white font-black py-4 rounded-2xl hover:bg-sky-600 transition-all shadow-xl shadow-sky-500/30 flex items-center justify-center gap-2 mt-6 uppercase tracking-wider text-sm disabled:opacity-50">
                  {isGenerating ? 'Üretiliyor...' : <>QR Kod Üret <ArrowRight size={20} /></>}
                </button>
              </form>
            </div>
            
            <div className="bg-sky-50 rounded-[2.5rem] p-10 shadow-inner border border-sky-100 flex flex-col items-center justify-center text-center">
              {qrValue ? (
                <div className="flex flex-col items-center animate-in zoom-in w-full">
                  <div className="bg-white p-6 rounded-3xl shadow-2xl mb-6" ref={qrRef}>
                    <QRCodeCanvas id="qr-canvas" value={qrValue} size={180} level="H" fgColor="#000080" />
                  </div>
                  <h3 className="font-black text-[#000080] text-lg uppercase tracking-wider">{city}</h3>
                  <p className="text-sky-600 font-bold text-sm mb-6">{magaza}</p>
                  <div className="flex gap-3 w-full">
                    <button onClick={downloadQR} className="flex-1 bg-sky-500 text-white py-3 rounded-2xl font-black uppercase text-[10px] flex justify-center gap-2 hover:bg-sky-600 shadow-lg"><Download size={18} /> İndir</button>
                    <button onClick={sendWhatsApp} className="flex-1 bg-emerald-500 text-white py-3 rounded-2xl font-black uppercase text-[10px] flex justify-center gap-2 hover:bg-emerald-600 shadow-lg"><MessageCircle size={18} /> WhatsApp</button>
                  </div>
                </div>
              ) : (<div className="text-sky-300 flex flex-col items-center opacity-50"><QrCode size={80} strokeWidth={1} /><p className="font-bold tracking-widest uppercase text-sm mt-4">QR Kod Bekleniyor</p></div>)}
            </div>
          </div>
        )}

        {activeTab === 'gorevler' && (
          <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100 animate-in fade-in slide-in-from-bottom-4">
            <h2 className="text-xl font-black text-emerald-500 mb-6 uppercase flex items-center gap-2"><ListChecks /> Operasyon Durumları</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 uppercase text-xs tracking-widest border-b border-slate-200">
                    <th className="p-4 font-black">Tarih</th><th className="p-4 font-black">Şehir / Mağaza</th><th className="p-4 font-black">Durum</th><th className="p-4 font-black text-center">Aksiyon</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tasks.map((task) => (
                    <tr key={task.id} className="hover:bg-slate-50 transition">
                      <td className="p-4 font-bold text-slate-500 text-sm">{task.dateStr}</td>
                      <td className="p-4 font-black text-[#000080]">{task.city} <span className="text-slate-400 font-bold text-sm ml-2">{task.magaza}</span></td>
                      <td className="p-4">
                        {task.isActive 
                          ? <span className="text-emerald-500 font-black text-[10px] bg-emerald-50 px-3 py-1 rounded-full uppercase tracking-widest">Açık</span>
                          : <span className="text-red-500 font-black text-[10px] bg-red-50 px-3 py-1 rounded-full uppercase tracking-widest">Kilitli</span>
                        }
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          {task.isActive && (
                            <button onClick={() => handleFinishTask(task.id, task.city, task.magaza)} className="bg-slate-800 text-white px-3 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-slate-700 transition flex items-center gap-1 shadow-md">
                              <LockKeyhole size={14} /> Bitir
                            </button>
                          )}
                          <button onClick={() => handleDeleteTask(task.id, task.city, task.magaza)} className="bg-red-50 text-red-500 px-3 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-red-500 hover:text-white transition flex items-center gap-1 shadow-sm border border-red-100">
                            <Trash2 size={14} /> Sil
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {tasks.length === 0 && <tr><td colSpan={4} className="p-8 text-center font-bold text-slate-400 tracking-widest uppercase">Görev Bulunamadı</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'blacklist' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 animate-in fade-in slide-in-from-bottom-4">
            <div className="bg-red-50 rounded-[2.5rem] p-8 border border-red-100">
              <h2 className="text-lg font-black text-red-700 mb-6 uppercase flex items-center gap-2"><ShieldAlert size={20} /> Fişleme Yap</h2>
              <form onSubmit={handleAddBlacklist} className="space-y-4">
                <input type="text" required className="w-full p-4 bg-white rounded-xl outline-none font-bold text-slate-700 text-sm" placeholder="Ad Soyad" value={blackName} onChange={(e) => setBlackName(e.target.value)} />
                <input type="tel" required className="w-full p-4 bg-white rounded-xl outline-none font-bold text-slate-700 text-sm" placeholder="Telefon Numarası" value={blackPhone} onChange={(e) => setBlackPhone(e.target.value)} />
                <textarea required className="w-full p-4 bg-white rounded-xl outline-none font-bold text-slate-700 text-sm resize-none h-24" placeholder="Kara listeye alınma sebebi..." value={blackReason} onChange={(e) => setBlackReason(e.target.value)} />
                <button type="submit" className="w-full bg-red-600 text-white font-black py-4 rounded-xl hover:bg-red-700 transition uppercase tracking-widest text-xs">Listeye Ekle</button>
              </form>
            </div>
            <div className="md:col-span-2 bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100">
              <h2 className="text-xl font-black text-slate-800 mb-6 uppercase flex items-center gap-2"><ShieldAlert className="text-red-500" /> Kara Liste Kayıtları</h2>
              <div className="overflow-x-auto max-h-[400px] overflow-y-auto pr-2">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 text-slate-400 uppercase text-[10px] tracking-widest border-b border-slate-200 sticky top-0">
                      <th className="p-4 font-black">Ad Soyad / Tel</th><th className="p-4 font-black">Sebep</th><th className="p-4 font-black text-center">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {blacklist.map((p) => (
                      <tr key={p.id} className="hover:bg-red-50 transition group">
                        <td className="p-4"><div className="font-black text-red-600 uppercase">{p.name}</div><div className="text-xs text-slate-500 font-bold">{p.phone || '-'}</div></td>
                        <td className="p-4 font-bold text-slate-600 text-sm max-w-[200px] break-words">{p.reason}</td>
                        <td className="p-4 text-center"><button onClick={() => handleDeleteBlacklist(p.id, p.name)} className="text-slate-300 hover:text-red-500 hover:bg-red-100 p-2 rounded-xl transition opacity-50 group-hover:opacity-100"><Trash2 size={18} /></button></td>
                      </tr>
                    ))}
                    {blacklist.length === 0 && <tr><td colSpan={3} className="p-8 text-center font-bold text-slate-400 tracking-widest uppercase">Kayıt Bulunamadı</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}