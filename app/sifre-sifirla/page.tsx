'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { auth } from '@/lib/firebase/client';
import { confirmPasswordReset } from 'firebase/auth';
import { Lock, CheckCircle, AlertCircle, Hexagon, Loader2 } from 'lucide-react';


function SifreSifirlaForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [newPassword, setNewPassword] = useState('');
  const [oobCode, setOobCode] = useState<string | null>(null);
  const [status, setStatus] = useState<'bekliyor' | 'yukleniyor' | 'basarili' | 'hata'>('bekliyor');
  const [errorMsg, setErrorMsg] = useState('');


  useEffect(() => {
    const code = searchParams.get('oobCode');
    if (code) {
      setOobCode(code);
    } else {
      setStatus('hata');
      setErrorMsg('Geçersiz veya eksik güvenlik kodu. Lütfen şifre sıfırlama mailini tekrar isteyin.');
    }
  }, [searchParams]);


  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oobCode) return;
    if (newPassword.length < 6) {
      setStatus('hata');
      setErrorMsg('Şifreniz en az 6 karakter olmalıdır.');
      return;
    }

    setStatus('yukleniyor');
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      setStatus('basarili');
      
     
      setTimeout(() => {
        router.push('/');
      }, 3000);

    } catch (err: any) {
      setStatus('hata');
      setErrorMsg('Bu linkin süresi dolmuş veya daha önce kullanılmış. Lütfen yeni bir mail isteyin.');
    }
  };

  return (
    <div className="w-full max-w-md bg-white rounded-[2rem] p-8 shadow-2xl border border-slate-100">
      {status === 'basarili' ? (
        <div className="text-center animate-in zoom-in duration-300">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-xl font-black text-slate-800 mb-2">Şifreniz Değiştirildi!</h2>
          <p className="text-sm font-bold text-slate-500">Ana sayfaya yönlendiriliyorsunuz...</p>
        </div>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-6">
          
          {status === 'hata' && (
            <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm font-bold flex items-start gap-3">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <p>{errorMsg}</p>
            </div>
          )}

          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 pl-2">Yeni Şifreniz</label>
            <div className="relative">
              <Lock className="absolute left-4 top-4 text-sky-500" size={20} />
              <input 
                type="password" 
                required
                disabled={!oobCode || status === 'yukleniyor'}
                className="w-full pl-12 pr-4 py-4 bg-slate-50 rounded-2xl outline-none border-2 border-transparent focus:border-sky-300 focus:bg-white transition-all font-bold text-slate-700 shadow-inner"
                placeholder="En az 6 karakter..."
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={!oobCode || status === 'yukleniyor' || newPassword.length < 6}
            className="w-full bg-[#000080] text-white font-black py-4 rounded-2xl hover:bg-blue-900 transition-all shadow-xl shadow-blue-900/30 disabled:opacity-50 uppercase tracking-widest text-sm"
          >
            {status === 'yukleniyor' ? 'Güncelleniyor...' : 'Şifremi Kaydet'}
          </button>
        </form>
      )}
    </div>
  );
}


export default function SifreSifirla() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-6 font-sans">
      <div className="mb-8 text-center flex flex-col items-center">
        <div className="w-20 h-20 mb-4 bg-white rounded-2xl shadow-lg border border-slate-100 flex items-center justify-center">
          <Hexagon size={40} className="text-[#000080]" strokeWidth={1.5} />
        </div>
        <h1 className="text-3xl font-black text-[#000080] uppercase tracking-tighter">Yönetim Paneli</h1>
        <p className="text-sky-600 font-bold tracking-[0.2em] mt-2 text-xs uppercase">Yeni Şifre Belirleme</p>
      </div>

      {}
      <Suspense fallback={<div className="flex items-center font-black text-[#000080]"><Loader2 className="animate-spin mr-2" /> Yükleniyor...</div>}>
        <SifreSifirlaForm />
      </Suspense>
    </div>
  );
}