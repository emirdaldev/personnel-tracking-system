import { dbAdmin } from '@/lib/firebase/admin';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import * as admin from 'firebase-admin';


const checkInSchema = z.object({
  opId: z.string().min(5),
  name: z.string().min(3).max(50).regex(/^[\p{L}\s]+$/u),
  phone: z.string().min(10).optional().or(z.literal('')),
  city: z.string(),
  magaza: z.string()
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validatedData = checkInSchema.parse(body);

    const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

    
    const taskDoc = await dbAdmin
      .collection('qr_tasks')
      .doc(validatedData.opId)
      .get();

    const taskData = taskDoc.data();

    if (!taskDoc.exists || !taskData?.isActive || taskData?.dateStr !== todayStr) {
      return NextResponse.json(
        { error: "Geçersiz veya süresi dolmuş operasyon kodu." },
        { status: 403 }
      );
    }

    
    const existing = await dbAdmin
      .collection('attendance')
      .where('name', '==', validatedData.name)
      .where('dateStr', '==', todayStr)
      .where('status', '==', 'Sahada')
      .get();

    if (!existing.empty) {
      return NextResponse.json(
        { error: "Sistemde zaten aktif bir mesainiz bulunuyor." },
        { status: 400 }
      );
    }

   
    const newDoc = await dbAdmin.collection('attendance').add({
      opId: validatedData.opId,
      name: validatedData.name,
      phone: validatedData.phone || 'Belirtilmedi',
      city: validatedData.city,
      magaza: validatedData.magaza,
      dateStr: todayStr,
      checkInTime: new Date().toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit'
      }),
      serverTimestamp: admin.firestore.FieldValue.serverTimestamp(),
      status: "Sahada",
      approved: false
    });

    return NextResponse.json({ id: newDoc.id });

  } catch (err) {
    console.error("API POST Error:", err);
    return NextResponse.json(
      { error: "Doğrulama hatası veya eksik bilgi gönderildi." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const { action, docId, approved, status } = await req.json();

    
    if (action === 'checkout' && docId) {
      await dbAdmin.collection('attendance').doc(docId).update({
        checkOutTime: new Date().toLocaleTimeString('tr-TR', {
          hour: '2-digit',
          minute: '2-digit'
        }),
        checkOutServerTime: admin.firestore.FieldValue.serverTimestamp(),
        status: status || "Mesaiyi Bitirdi" 
      });

      return NextResponse.json({ success: true });
    }

   
    if (action === 'approve' && docId) {
      await dbAdmin.collection('attendance').doc(docId).update({
        approved: approved
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Geçersiz işlem türü." }, { status: 400 });

  } catch (err) {
    console.error("API PATCH Error:", err);
    return NextResponse.json({ error: "İşlem sırasında sunucu hatası oluştu." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { docId } = await req.json();

    if (!docId) {
      return NextResponse.json({ error: "Kayıt kimliği (ID) belirtilmedi." }, { status: 400 });
    }

    await dbAdmin.collection('attendance').doc(docId).delete();

    return NextResponse.json({ success: true });

  } catch (err) {
    console.error("API DELETE Error:", err);
    return NextResponse.json({ error: "Kayıt silinirken sunucu hatası oluştu." }, { status: 500 });
  }
}