import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { sendEstimatePdfToCustomerAndMarkSent } from '@/lib/estimate-email';

/** POST — generate estimate PDF and email to customer (e.g. after adding line items). */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const { id: estimateId } = await params;

    const { data: exists } = await supabaseAdmin.from('crm_estimates').select('id').eq('id', estimateId).maybeSingle();

    if (!exists) {
      return NextResponse.json({ error: 'Estimate not found' }, { status: 404 });
    }

    const emailResult = await sendEstimatePdfToCustomerAndMarkSent(estimateId);

    const { data: estimateFresh } = await supabaseAdmin
      .from('crm_estimates')
      .select()
      .eq('id', estimateId)
      .single();

    return NextResponse.json({
      estimate: estimateFresh,
      email: emailResult.ok
        ? 'skipped' in emailResult && emailResult.skipped
          ? { sent: false, reason: emailResult.skipped }
          : { sent: true, id: 'emailId' in emailResult ? emailResult.emailId : undefined }
        : { sent: false, error: emailResult.error },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to email estimate' }, { status: 500 });
  }
}
