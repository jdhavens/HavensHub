import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function POST(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        {
          error: 'Supabase admin client not configured',
          details: 'Set SUPABASE_SERVICE_ROLE_KEY in .env.local and restart the server.',
        },
        { status: 500 }
      );
    }

    // Only allow bootstrap if no users exist yet
    const { count, error: countError } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true });

    if (countError) {
      return NextResponse.json(
        { error: 'Failed to check existing users', details: countError.message },
        { status: 500 }
      );
    }

    if ((count || 0) > 0) {
      return NextResponse.json(
        { error: 'Bootstrap disabled', details: 'At least one user already exists.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const email = (body?.email || '').trim();
    const password = body?.password || '';
    const fullName = (body?.fullName || '').trim() || null;
    const phone = (body?.phone || '').trim() || null;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
      },
    });

    if (authError || !authData.user) {
      return NextResponse.json(
        {
          error: 'Failed to create auth user',
          details: authError?.message || authError?.code || 'Unknown error',
        },
        { status: 500 }
      );
    }

    // Ensure profile has admin role and active status
    const { error: profileError } = await supabase
      .from('users')
      .update({
        full_name: fullName,
        role: 'admin',
        phone,
        is_active: true,
      })
      .eq('id', authData.user.id);

    if (profileError) {
      return NextResponse.json(
        { error: 'Auth user created, but profile update failed', details: profileError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, message: 'Initial admin user created.' });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Bootstrap failed',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
