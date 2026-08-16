import { dbAdmin } from '@/lib/firebase/admin';
import { NextResponse } from 'next/server';
import { SignJWT } from 'jose';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'default-secret-key-change-in-production'
);

export async function POST(req: Request) {
  try {
    const { uid } = await req.json();

    if (!uid) {
      return NextResponse.json({ error: 'UID parameter is missing.' }, { status: 400 });
    }

    const userDoc = await dbAdmin.collection('users').doc(uid).get();
    
    if (!userDoc.exists) {
      return NextResponse.json(
        { error: 'Sistemde yetkiniz tanımlanmamış. Lütfen yönetici ile iletişime geçin.' }, 
        { status: 401 }
      );
    }

    const userData = userDoc.data();
    const role = userData?.role;

    if (!role) {
      return NextResponse.json(
        { error: 'Hesabınız için rol ataması yapılmamış.' }, 
        { status: 401 }
      );
    }

    const token = await new SignJWT({ uid, role })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('12h')
      .sign(JWT_SECRET);

    const response = NextResponse.json({ success: true, role });

    response.cookies.set({
      name: 'app_auth_token',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 12
    });

    return response;

  } catch (error) {
    console.error('Authentication API Error:', error);
    return NextResponse.json(
      { error: 'Sunucu tarafında bir hata oluştu.' }, 
      { status: 500 }
    );
  }
}