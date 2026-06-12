import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { supabaseAdmin } from '@/lib/supabase-admin';
import type { User } from '@/lib/types';

// GET all users (admin/manager only)
export async function GET() {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching users:', error);
      return NextResponse.json({ 
        error: error.message,
        details: error.details,
        code: error.code
      }, { status: 500 });
    }

    // Transform database fields to match frontend interface
    const users: User[] = data.map((user) => ({
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      phone: user.phone,
      isActive: user.is_active,
      createdAt: user.created_at,
      updatedAt: user.updated_at,
    }));

    return NextResponse.json(users);
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch users' },
      { status: 500 }
    );
  }
}

// POST create new user (admin/manager only)
export async function POST(request: Request) {
  try {
    // Check if admin client is available
    if (!supabaseAdmin) {
      console.error('Supabase admin client not initialized. Check SUPABASE_SERVICE_ROLE_KEY environment variable.');
      return NextResponse.json(
        { 
          error: 'Server configuration error',
          details: 'SUPABASE_SERVICE_ROLE_KEY environment variable is missing. Please add it to your .env.local file.'
        },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { email, fullName, role, phone, isActive, password } = body;

    if (!email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      );
    }

    // Generate a random password if not provided
    const userPassword = password || Math.random().toString(36).slice(-12) + Math.random().toString(36).slice(-12) + 'A1!';

    // Step 1: Create auth user in Supabase Auth using admin client
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: userPassword,
      email_confirm: true, // Auto-confirm email
      user_metadata: {
        full_name: fullName || null,
      },
    });

    if (authError) {
      console.error('Error creating auth user:', authError);
      return NextResponse.json({ 
        error: authError.message,
        details: 'Failed to create authentication user',
        code: authError.status
      }, { status: 500 });
    }

    if (!authData.user) {
      return NextResponse.json(
        { error: 'Failed to create user - no user data returned' },
        { status: 500 }
      );
    }

    // Step 2: Update the user profile (created automatically by trigger, but we update it)
    const { data: profileData, error: profileError } = await supabase
      .from('users')
      .update({
        full_name: fullName || null,
        role: role || 'user',
        phone: phone || null,
        is_active: isActive !== undefined ? isActive : true,
      })
      .eq('id', authData.user.id)
      .select()
      .single();

    if (profileError) {
      console.error('Error updating user profile:', profileError);
      // Try to clean up auth user if profile update fails
      try {
        await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      } catch (deleteError) {
        console.error('Error cleaning up auth user:', deleteError);
      }
      return NextResponse.json({ 
        error: profileError.message,
        details: 'Failed to update user profile',
        code: profileError.code
      }, { status: 500 });
    }

    // Transform response
    const user: User = {
      id: profileData.id,
      email: profileData.email,
      fullName: profileData.full_name,
      role: profileData.role,
      phone: profileData.phone,
      isActive: profileData.is_active,
      createdAt: profileData.created_at,
      updatedAt: profileData.updated_at,
    };

    return NextResponse.json({ 
      user,
      temporaryPassword: !password ? userPassword : undefined,
      message: password ? 'User created successfully' : 'User created successfully. Temporary password generated.'
    }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to create user', 
        details: error instanceof Error ? error.message : 'Unknown error',
        type: error instanceof Error ? error.constructor.name : typeof error
      },
      { status: 500 }
    );
  }
}
