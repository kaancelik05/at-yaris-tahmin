import { NextResponse } from 'next/server';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const res = await fetch(`https://api.hipodrom.com/api/web/v1/tjk/race/${id}`, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0',
      },
      next: { revalidate: 300 }, // cache for 5 min
    });

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: 'Yarış verisi alınamadı' },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Race API error:', error);
    return NextResponse.json(
      { success: false, error: 'API bağlantı hatası' },
      { status: 500 }
    );
  }
}
