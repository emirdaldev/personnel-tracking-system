import { NextResponse } from 'next/server';
import { dbAdmin } from '@/lib/firebase/admin'; 
import * as admin from 'firebase-admin';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, city, magaza, createdBy, name, phone, reason, addedBy } = body;

   
    const today = new Date();
    const dateStr = today.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' }).split('.').reverse().join('-');

   
    if (action === 'create_qr') {
      const pin = Math.floor(1000 + Math.random() * 9000).toString();

      const taskRef = await dbAdmin.collection('qr_tasks').add({
        city,
        magaza,
        pin,
        createdBy,
        dateStr,
        isActive: true,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
      });

      return NextResponse.json({ id: taskRef.id, pin }, { status: 200 });
    }

    
    if (action === 'add_blacklist') {
      await dbAdmin.collection('blacklist').add({ 
        name, 
        phone: phone || 'Belirtilmedi',
        reason, 
        addedBy, 
        dateStr,
        timestamp: admin.firestore.FieldValue.serverTimestamp() 
      });
      
      return NextResponse.json({ success: true }, { status: 200 });
    }

    return NextResponse.json({ error: 'Geçersiz işlem türü belirtildi.' }, { status: 400 });

  } catch (error: any) {
    console.error('API POST Error:', error);
    return NextResponse.json({ error: 'İşlem sırasında sunucu hatası oluştu.' }, { status: 500 });
  }
}