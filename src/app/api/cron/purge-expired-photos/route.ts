import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';

export async function GET(req: NextRequest) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return NextResponse.json({ purged_count: 0, mode: 'demo_sandbox' });
  }

  const nowIso = new Date().toISOString();
  const { data: expired } = await supabaseAdmin
    .from('attendance_logs')
    .select('id, selfie_storage_path')
    .not('selfie_storage_path', 'is', null)
    .is('photo_purged_at', null)
    .lte('photo_expires_at', nowIso)
    .limit(200);

  if (!expired || expired.length === 0) {
    return NextResponse.json({ purged_count: 0 });
  }

  const paths = expired.map((r) => r.selfie_storage_path).filter(Boolean) as string[];
  await supabaseAdmin.storage.from('attendance-photos').remove(paths);
  await supabaseAdmin
    .from('attendance_logs')
    .update({ selfie_storage_path: null, photo_purged_at: nowIso })
    .in('id', expired.map((r) => r.id));

  return NextResponse.json({ purged_count: expired.length });
}
