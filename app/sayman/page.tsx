'use client';

import { useState, useEffect, Suspense } from 'react';
import { db } from '@/lib/firebase/client';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore'; 
import { CheckCircle2, User, MapPin, ShieldCheck, AlertTriangle, Loader2, Ban, Phone, LockKeyhole } from 'lucide-react';

function SaymanFormu() {
  const [params, setParams] = useState({ opId: '', sehir: 'Belirtilmedi', magaza: 'Belirtilmedi' });
  const [isValidQr, setIsValidQr] = useState<boolean | null>(null);
  
 
  const [isLocked, setIsLocked] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sessionStatus, setSessionStatus] = useState<'idle' | 'checked_in' | 'completed'>('idle');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isAutoFinishing, setIsAutoFinishing] = useState(false);
  const [isBlacklisted, setIsBlacklisted] = useState(false);

  
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const opId = urlParams.get('opId');
    const sehir = urlParams.get('sehir') || 'Belirtilmedi';
    const magaza = urlParams.get('magaza') || 'Belirtilmedi';

    setParams({ opId: opId || '', sehir, magaza });

    const verify = async () => {
      if (!opId) { 
        setIsValidQr(false); 
        return; 
      }
      try {
        const docRef = doc(db, "qr_tasks", opId);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) { 
          const data = docSnap.data();
          if (data.isActive === false) {
            setIsLocked(true);
          }
          setIsValidQr(true); 
        } else { 
          setIsValidQr(false); 
        }
      } catch (err) { 
        setIsValidQr(false); 
      }
    };
    verify();
  }, []);

  
  useEffect(() => {
    const savedSession = localStorage.getItem('app_sayman_session');
    
    if (savedSession && params.opId && isValidQr === true) {
      const data = JSON.parse(savedSession);

      if (data.opId !== params.opId) {
        localStorage.removeItem('app_sayman_session');
        setSessionStatus('idle');
        return;
      }

      if (data.status === 'completed') {
        setSessionStatus('completed');
        setName(data.name);
      } 
      else if (data.status === 'checked_in') {
        setName(data.name);
        setSessionId(data.docId);

        const navEntries = window.performance.getEntriesByType('navigation');
        const isReload = navEntries.length > 0 && (navEntries[0] as PerformanceNavigationTiming).type === 'reload';

        if (!isReload && !isAutoFinishing) {
          autoCheckOut(data.docId, data.name);
        } else {
          setSessionStatus('checked_in');
        }
      }
    }
  }, [params.opId, isValidQr]);

  
  const autoCheckOut = async (docId: string, personnelName: string) => {
    setIsAutoFinishing(true);
    try {
      await fetch('/api/attendance', { 
        method: 'PATCH', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ action: 'checkout', docId: docId }) 
      });
      const sessionData = { 
        status: 'completed', 
        docId: docId, 
        name: personnelName, 
        opId: params.opId 
      };
      localStorage.setItem('app_sayman_session', JSON.stringify(sessionData));
      setSessionStatus('completed');
    } catch (error) { 
      console.error("Auto Checkout Error:", error); 
    } finally { 
      setIsAutoFinishing(false); 
    }
  };

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    
    try {
      const blacklistRef = collection(db, "blacklist");
      const qBlacklist = query(blacklistRef, where("phone", "==", phone.trim()));
      const querySnapshot = await getDocs(qBlacklist);

      if (!querySnapshot.empty) { 
        setIsBlacklisted(true); 
        setIsSubmitting(false); 
        return; 
      }

      const response = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          opId: params.opId, 
          name: name.trim(), 
          phone: phone.trim(), 
          city: params.sehir, 
          magaza: params.magaza 
        })
      });

      const result = await response.json();
      if (!response.ok) { 
        alert(result.error || "İşlem başarısız!"); 
        return; 
      }

      const sessionData = { 
        status: 'checked_in', 
        docId: result.id, 
        name: name.trim(), 
        opId: params.opId 
      };
      localStorage.setItem('app_sayman_session', JSON.stringify(sessionData));
      setSessionId(result.id);
      setSessionStatus('checked_in');
    } catch (error) { 
      alert("Hata oluştu! Bağlantınızı kontrol edin."); 
    } finally { 
      setIsSubmitting(false); 
    }
  };

  

  if (isValidQr === null || isAutoFinishing) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-[#000080] font-black uppercase tracking-widest">
        <Loader2 size={48} className="animate-spin mb-4" />
        {isAutoFinishing ? 'ÇIKIŞ İŞLEMİ YAPILIYOR...' : 'SİSTEM DOĞRULANIYOR...'}
      </div>
    );
  }

  if (isValidQr === false) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center animate-in zoom-in duration-300">
        <div className="w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl p-8 border border-red-100">
          <AlertTriangle size={64} className="text-red-500 mx-auto mb-6" />
          <h2 className="text-2xl font-black text-red-600 uppercase mb-2">GEÇERSİZ QR KOD</h2>
          <p className="text-slate-500 font-bold mb-4 uppercase">Süresi dolmuş veya hatalı QR.</p>
        </div>
      </div>
    );
  }

  if (isBlacklisted) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 text-center animate-in zoom-in duration-300">
        <div className="w-full max-w-md bg-red-600 rounded-[2.5rem] shadow-2xl shadow-red-900/50 p-8 border-4 border-red-500">
          <Ban size={72} className="text-white mx-auto mb-6 drop-shadow-lg" />
          <h2 className="text-3xl font-black text-white uppercase mb-4 tracking-widest">SİSTEME GİRİŞİNİZ ENGELLENDİ</h2>
          <div className="bg-red-900/50 p-4 rounded-2xl">
            <p className="text-red-100 font-bold uppercase text-sm leading-relaxed">
              Sayın <span className="text-white font-black">{name}</span>,<br/> Sisteme giriş yetkiniz bulunmamaktadır. Lütfen İK departmanı ile iletişime geçiniz.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 font-sans text-slate-800">
      <div className="w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-100 relative">
        
        <div className="bg-[#000080] p-8 text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
          <div className="relative z-10 flex flex-col items-center">
            <div className="bg-white p-3 rounded-2xl shadow-lg mb-4 text-[#000080]"><ShieldCheck size={32} /></div>
            <h1 className="text-white text-2xl font-black uppercase tracking-widest mb-1">Güvenli Giriş</h1>
            <div className="flex items-center gap-2 text-sky-200 text-sm font-bold bg-white/10 px-4 py-2 rounded-xl mt-2 backdrop-blur-sm">
              <MapPin size={16} /> {params.sehir} - {params.magaza}
            </div>
          </div>
        </div>
        
        <div className="p-8">
          
          {sessionStatus === 'idle' && isLocked && (
            <div className="text-center animate-in zoom-in duration-300">
              <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-500">
                <LockKeyhole size={40} />
              </div>
              <h2 className="text-xl font-black text-slate-800 uppercase mb-2">OPERASYON TAMAMLANDI</h2>
              <p className="text-slate-500 font-bold mb-4 uppercase text-xs leading-relaxed">
                Bu lokasyona ait operasyon <br/> <span className="text-[#000080] font-black">Yönetim Merkezi</span> tarafından bitirilmiş ve kilitlenmiştir.
              </p>
            </div>
          )}

          {sessionStatus === 'idle' && !isLocked && (
            <form onSubmit={handleCheckIn} className="space-y-6 animate-in fade-in duration-500">
              <p className="text-center text-sm font-bold text-slate-500 mb-6 uppercase tracking-tight text-[10px]">Mesaiye başlamak için bilgilerinizi giriniz.</p>
              <div>
                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 pl-2">Ad Soyad</label>
                <div className="relative">
                  <User className="absolute left-4 top-4 text-sky-400" size={20} />
                  <input type="text" required className="w-full pl-12 pr-4 py-4 bg-slate-50 rounded-2xl outline-none border-2 border-transparent focus:border-sky-300 transition-all font-bold text-slate-700 uppercase" placeholder="Örn: Ahmet Yılmaz" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 pl-2">Telefon Numarası</label>
                <div className="relative">
                  <Phone className="absolute left-4 top-4 text-sky-400" size={20} />
                  <input type="tel" required maxLength={15} className="w-full pl-12 pr-4 py-4 bg-slate-50 rounded-2xl outline-none border-2 border-transparent focus:border-sky-300 transition-all font-bold text-slate-700" placeholder="Örn: 0532 123 45 67" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>
              <button type="submit" disabled={isSubmitting} className="w-full bg-[#000080] text-white font-black py-4 rounded-2xl hover:bg-blue-900 transition-all shadow-xl shadow-blue-900/30 flex items-center justify-center gap-2 uppercase tracking-wider mt-2">
                {isSubmitting ? 'KONTROL EDİLİYOR...' : 'Mesaiye Başla'}
              </button>
            </form>
          )}

          {sessionStatus === 'checked_in' && (
            <div className="text-center animate-in zoom-in duration-300 py-6">
              <div className="w-20 h-20 bg-green-100 text-green-500 rounded-full flex items-center justify-center mx-auto mb-6 border-4 border-green-50 animate-pulse"><CheckCircle2 size={40} /></div>
              <h2 className="text-xl font-black text-slate-800 uppercase mb-4 tracking-tighter">Mesai Devam Ediyor</h2>
              <div className="bg-sky-50 border border-sky-100 p-6 rounded-[2rem] text-left">
                <p className="text-xs font-bold text-slate-600 uppercase leading-relaxed text-center">
                  Hoş Geldin, <span className="text-[#000080] block text-lg my-1">{name}</span> Giriş işleminiz başarıyla yapıldı. <br/><br/>
                  <span className="text-red-500 font-black text-[10px]">Çıkış yapmak için mesai sonunda QR kodu tekrar okutun.</span>
                </p>
              </div>
            </div>
          )}

          {sessionStatus === 'completed' && (
            <div className="text-center animate-in zoom-in duration-300 space-y-4">
              <div className="w-20 h-20 bg-sky-100 text-[#000080] rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-sky-50 shadow-inner"><CheckCircle2 size={40} /></div>
              <h2 className="text-xl font-black text-[#000080] uppercase tracking-tighter text-center">Mesai Sona Erdi</h2>
              <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100">
                <p className="text-sm font-bold text-slate-500 uppercase leading-relaxed text-center">
                  Sayın <span className="text-[#000080]">{name}</span>, bu operasyon için çıkış işleminiz başarıyla kaydedildi. İyi dinlenmeler!
                </p>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default function SaymanSayfasi() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-[#000080] font-black uppercase tracking-widest">Yükleniyor...</div>}>
      <SaymanFormu />
    </Suspense>
  );
}