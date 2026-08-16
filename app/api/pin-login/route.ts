import { dbAdmin } from '@/lib/firebase/admin';
import { NextResponse } from 'next/server';

const rateLimitMap = new Map<string, { count: number; time: number }>();

export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown-ip';
    const { pin } = await req.json();

    if (!pin) {
      return NextResponse.json({ error: 'PIN kodu gereklidir.' }, { status: 400 });
    }

    const attempts = rateLimitMap.get(ip) || { count: 0, time: Date.now() };

    if (attempts.count >= 5 && Date.now() - attempts.time < 5 * 60 * 1000) {
      return NextResponse.json(
        { error: 'Çok fazla hatalı deneme yapıldı. Lütfen 5 dakika bekleyiniz.' },
        { status: 429 }
      );
    }

    const today = new Date();
    const todayStr = today
      .toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })
      .split('.')
      .reverse()
      .join('-');

    const snapshot = await dbAdmin
      .collection('qr_tasks')
      .where('pin', '==', pin)
      .where('dateStr', '==', todayStr)
      .limit(1)
      .get();

    if (snapshot.empty) {
      rateLimitMap.set(ip, {
        count: attempts.count + 1,
        time: Date.now(),
      });

      return NextResponse.json(
        { error: 'Hatalı veya süresi dolmuş PIN kodu girdiniz.' },
        { status: 401 }
      );
    }

    const taskDoc = snapshot.docs[0];
    const taskData = taskDoc.data();

    if (!taskData?.isActive) {
      return NextResponse.json(
        { error: 'Bu operasyon kodu artık aktif değildir.' },
        { status: 401 }
      );
    }

    rateLimitMap.delete(ip);

    const response = NextResponse.json({
      success: true,
      task: {
        id: taskDoc.id,
        ...taskData,
      },
    });

    response.cookies.set({
      name: 'app_admin_token',
      value: `admin_auth_${taskDoc.id}`,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 8,
    });

    response.cookies.set({
      name: 'app_role',
      value: 'admin',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 8,
    });

    return response;
  } catch (error) {
    console.error('Authentication API Error:', error);

    return NextResponse.json(
      { error: 'İşlem sırasında sunucu hatası oluştu.' },
      { status: 500 }
    );
  }
}