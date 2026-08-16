import { NextResponse } from 'next/server';

export async function POST() {
  try {
    const response = NextResponse.json({ success: true, message: 'Başarıyla çıkış yapıldı.' });

    
    response.cookies.delete('app_auth_token');

    return response;

  } catch (error) {
    console.error('API Logout Error:', error);
    return NextResponse.json(
      { error: 'Çıkış işlemi sırasında sunucu hatası oluştu.' }, 
      { status: 500 }
    );
  }
}