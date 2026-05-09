import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const tarih = searchParams.get('tarih');
  const sehir = searchParams.get('sehir');
  const kosNo = searchParams.get('kosNo');
  const formaNo = searchParams.get('formaNo');

  if (!tarih || !sehir || !kosNo || !formaNo) {
    return NextResponse.json(
      { error: 'Eksik parametre: tarih, sehir, kosNo, formaNo gerekli' },
      { status: 400 }
    );
  }

  try {
    const encodedSehir = encodeURIComponent(sehir);
    const url = `https://apix.hipodrom.com/serviss/hipodromxdatatransfer.asmx/MAtFormSonKosular?Tarih=${tarih}&Sehir=${encodedSehir}&KosNo=${kosNo}&FormaNo=${formaNo}`;

    const res = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0',
      },
    });

    if (!res.ok) {
      return NextResponse.json([], { status: 200 });
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Horse stats API error:', error);
    return NextResponse.json([], { status: 200 });
  }
}
