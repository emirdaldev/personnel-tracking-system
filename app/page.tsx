'use client';

import { useState, useEffect } from 'react';
import { auth } from '@/lib/firebase/client';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { Lock, Mail, ArrowRight, KeyRound, Hexagon } from 'lucide-react';

export default function SistemGirisKapisi() {
  const router = useRouter();
  
  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Security: Lockout Mechanism & LocalStorage
  const [attempts, setAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [securityCode, setSecurityCode] = useState('');
  const [enteredCode, setEnteredCode] = useState('');
  
  // Hydration state
  const [isMounted, setIsMounted] = useState(false);

  // --- 1. INITIALIZE SECURITY STATE FROM STORAGE ---
  useEffect(() => {
    setIsMounted(true);
    const savedLocked = localStorage.getItem('app_isLocked');
    const savedAttempts = localStorage.getItem('app_attempts');
    const savedCode = localStorage.getItem('app_securityCode');

    if (savedLocked === 'true') {
      setIsLocked(true);
      setSecurityCode(savedCode || '');
    }
    if (savedAttempts) {
      setAttempts(parseInt(savedAttempts));
    }
  }, []);

  // --- 2. PERSIST SECURITY STATE ---
  useEffect(() => {
    if (!isMounted) return; 
    localStorage.setItem('app_attempts', attempts.toString());
    localStorage.setItem('app_isLocked', isLocked.toString());
    if (securityCode) {
      localStorage.setItem('app_securityCode', securityCode);
    } else {
      localStorage.removeItem('app_securityCode');
    }
  }, [attempts, isLocked, securityCode, isMounted]);

  // --- 3. AUTHENTICATION & ROLE ROUTING ---
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (isLocked) {
      setError('Hesabınız kilitli. Lütfen e-postanıza gönderilen güvenlik kodunu girin.');
      return;
    }

    setLoading(true);

    try {
      // 1. Firebase Auth Verification
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const uid = userCredential.user.uid;

      // 2. JWT & Role Assignment via Custom API
      const res = await fetch('/api/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Sisteme giriş yetkiniz tanımlanmamış.');
      }

      // 3. Reset Security Locks on Success
      setAttempts(0);
      setIsLocked(false);
      setSecurityCode('');
      localStorage.removeItem('app_attempts');
      localStorage.removeItem('app_isLocked');

      // 4. Role-based Routing
      if (data.role === 'admin') {
        router.push('/takip');
      } else if (data.role === 'ik') {
        router.push('/ik');
      } else if (data.role === 'yonetici') {
        router.push('/yonetici');
      } else {
        setError('Sisteme giriş yetkiniz tanımlanmamış.');
      }

    } catch (err: any) {
      console.error("Giriş Hatası:", err);
      
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);

      if (newAttempts >= 4) {
        // 4. LOCKDOWN & NOTIFICATION PROTOCOL
        setIsLocked(true);
        const generatedCode = Math.floor(100000 + Math.random() * 900000).toString(); 
        setSecurityCode(generatedCode);

        try {
          await fetch('/api/send-mail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, code: generatedCode })
          });
        } catch (mailErr) {
          console.error("Mail gönderilemedi:", mailErr);
        }

        setError('Çok fazla hatalı deneme! Güvenlik amacıyla hesabınız kilitlendi. E-postanıza 6 haneli bir kilit açma kodu gönderdik.');
      } else {
        setError(err.message === 'Sisteme giriş yetkiniz tanımlanmamış.' 
          ? err.message 
          : `E-posta adresi veya şifre hatalı! Kalan deneme hakkınız: ${4 - newAttempts}`);
      }
    } finally {
      setLoading(false);
    }
  };

  // --- 4. SECURITY CODE VERIFICATION ---
  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (enteredCode === securityCode) {
      setIsLocked(false);
      setAttempts(0);
      setSecurityCode('');
      setEnteredCode('');
      setSuccessMsg('Kilit başarıyla açıldı! Şimdi doğru şifrenizle giriş yapabilirsiniz.');
      setError('');
      
      localStorage.removeItem('app_attempts');
      localStorage.removeItem('app_isLocked');
      localStorage.removeItem('app_securityCode');
    } else {
      setError('Hatalı güvenlik kodu! Lütfen e-postanızı kontrol edin.');
    }
  };

  // --- 5. PASSWORD RESET PROTOCOL ---
  const handleResetPassword = async () => {
    setError('');
    setSuccessMsg('');
    if (!email) {
      setError("Şifrenizi sıfırlamak için önce yukarıya e-posta adresinizi yazın.");
      return;
    }
    try {
      setLoading(true);
      await sendPasswordResetEmail(auth, email);
      setSuccessMsg("Şifre sıfırlama bağlantısı e-postanıza gönderildi!");
    } catch (err: any) {
      setError("Bu e-posta adresine ait bir hesap bulunamadı.");
    } finally {
      setLoading(false);
    }
  };

  if (!isMounted) return null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-6 font-sans">
      
      {/* BRANDING (White-label Logo & Headers) */}
      <div className="mb-10 text-center flex flex-col items-center">
        <div className="w-40 h-40 mb-2 relative flex items-center justify-center bg-slate-100 rounded-full shadow-inner">
          {/* White-label ikon. İstersen buraya <img> etiketiyle kendi genel logonu koyabilirsin. */}
          <Hexagon size={80} className="text-[#000080]" strokeWidth={1.5} />
        </div>
        <h1 className="text-4xl font-black text-[#000080] tracking-tighter uppercase mt-4">Yönetim Paneli</h1>
        <p className="text-sky-600 font-bold tracking-[0.4em] mt-2 text-xs uppercase">Saha Operasyon Merkezi</p>
      </div>

      <div className="w-full max-w-md bg-white rounded-[2.5rem] p-10 shadow-[0_20px_60px_rgba(14,165,233,0.15)] border border-sky-50 relative overflow-hidden">
        <div className="absolute -top-20 -right-20 w-40 h-40 bg-sky-50 rounded-full blur-3xl opacity-50"></div>
        
        {/* LOCKDOWN SCREEN */}
        {isLocked ? (
          <form onSubmit={handleVerifyCode} className="space-y-6 relative z-10">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <KeyRound size={32} />
              </div>
              <h2 className="text-xl font-black text-[#000080]">Hesabınız Kilitlendi</h2>
              <p className="text-sm text-slate-500 font-medium mt-2">Kayıtlı e-posta adresinize 6 haneli bir güvenlik kodu gönderdik.</p>
            </div>
            
            {error && <div className="p-4 bg-red-50 text-red-600 text-sm font-bold rounded-xl text-center border border-red-100">{error}</div>}
            
            <div className="space-y-2">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest pl-4">Güvenlik Kodu</label>
              <input 
                type="text" 
                maxLength={6}
                value={enteredCode}
                onChange={(e) => setEnteredCode(e.target.value)}
                className="w-full bg-slate-50 border-2 border-transparent focus:border-sky-300 rounded-2xl px-6 py-4 font-black text-center text-2xl tracking-[0.5em] text-[#000080] outline-none transition-all shadow-inner"
                placeholder="000000"
                required
              />
            </div>
            <button 
              type="submit" 
              className="w-full bg-[#000080] text-white font-black py-4 rounded-2xl hover:bg-blue-900 transition-all shadow-xl shadow-blue-900/30 uppercase tracking-wider text-sm"
            >
              Kilidi Aç
            </button>
          </form>

        ) : (
          /* STANDARD LOGIN SCREEN */
          <form onSubmit={handleLogin} className="space-y-5 relative z-10">
            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 pl-2">E-Posta Adresi</label>
              <div className="relative">
                <Mail className="absolute left-4 top-4 text-sky-500" size={20} />
                <input 
                  type="email" 
                  required
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 rounded-2xl outline-none border-2 border-transparent focus:border-sky-300 focus:bg-white transition-all font-bold text-slate-700 shadow-inner"
                  placeholder="ornek@sirketiniz.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 pl-2">Şifre</label>
              <div className="relative">
                <Lock className="absolute left-4 top-4 text-sky-500" size={20} />
                <input 
                  type="password" 
                  required
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 rounded-2xl outline-none border-2 border-transparent focus:border-sky-300 focus:bg-white transition-all font-bold text-slate-700 shadow-inner"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="text-right mt-2">
                <button 
                  type="button" 
                  onClick={handleResetPassword}
                  className="text-xs font-bold text-sky-500 hover:text-[#000080] transition-colors uppercase"
                >
                  Şifremi Unuttum?
                </button>
              </div>
            </div>

            {error && (
              <div className="p-4 bg-red-50 text-red-600 text-sm font-bold rounded-xl text-center border border-red-100 animate-in fade-in">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="p-4 bg-green-50 text-green-600 text-sm font-bold rounded-xl text-center border border-green-100 animate-in fade-in">
                {successMsg}
              </div>
            )}

            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-[#000080] text-white font-black py-4 rounded-2xl hover:bg-blue-900 transition-all shadow-xl shadow-blue-900/30 flex items-center justify-center gap-2 disabled:opacity-70 group mt-4 uppercase tracking-wider text-sm"
            >
              {loading ? 'Bağlanıyor...' : (
                <>Sisteme Giriş Yap <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" /></>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}