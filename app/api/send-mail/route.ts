import { NextResponse } from 'next/server';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(request: Request) {
  try {
    const { email, code } = await request.json();

    if (!email || !code) {
      return NextResponse.json(
        { error: 'E-posta adresi ve güvenlik kodu gereklidir.' }, 
        { status: 400 }
      );
    }

    const data = await resend.emails.send({
      from: 'Güvenlik Sistemi <onboarding@resend.dev>',
      to: email,
      subject: 'Yönetim Paneli - Güvenlik Kodunuz',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 40px; background-color: #f8fafc; border-radius: 10px; max-width: 500px; margin: 0 auto; border: 1px solid #e2e8f0;">
          <div style="text-align: center; margin-bottom: 20px;">
            <h2 style="color: #000080; margin: 0; font-size: 24px; text-transform: uppercase; letter-spacing: 1px;">YÖNETİM PANELİ</h2>
            <p style="color: #64748b; font-size: 12px; letter-spacing: 2px; text-transform: uppercase;">Saha Operasyon Merkezi</p>
          </div>
          <p style="color: #334155; font-size: 16px; text-align: center;">Sisteme güvenli giriş yapmak veya hesabınızın kilidini açmak için onay kodunuz:</p>
          <div style="background-color: #ffffff; padding: 20px; border-radius: 10px; text-align: center; margin: 30px 0; border: 2px dashed #cbd5e1;">
            <h1 style="color: #000080; font-size: 36px; letter-spacing: 8px; margin: 0;">${code}</h1>
          </div>
          <p style="color: #ef4444; font-size: 12px; text-align: center; font-weight: bold;">Güvenliğiniz için bu kodu kimseyle paylaşmayınız.</p>
        </div>
      `
    });

    return NextResponse.json({ success: true, data });
    
  } catch (error) {
    console.error('Mail API Error:', error);
    return NextResponse.json(
      { error: 'Mail gönderimi sırasında sunucu hatası oluştu.' }, 
      { status: 500 }
    );
  }
}