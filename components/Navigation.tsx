'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Home, Users, Settings, Award, LogOut, Shield, Calendar, Package, MapPinned } from 'lucide-react';

export default function Navigation() {
  const pathname = usePathname();
  const router = useRouter();

  const navItems = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/customers', label: 'Customers', icon: Users },
    { href: '/appointments', label: 'Schedule', icon: Calendar },
    { href: '/appointments/map', label: 'Day map', icon: MapPinned },
    { href: '/pricing-catalog', label: 'Catalog', icon: Package },
    { href: '/membership', label: 'Membership', icon: Award },
    { href: '/admin', label: 'Admin', icon: Shield },
    { href: '/settings', label: 'Settings', icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href === '/appointments') return pathname === '/appointments' || pathname === '/appointments/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  if (pathname === '/login') {
    return null;
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 bg-white border-r" style={{ borderColor: '#e5e5e5' }}>
        <div className="flex items-center justify-center h-16 px-4 border-b" style={{ borderColor: '#e5e5e5' }}>
          {/* Logo - Update src to match your logo filename (logo.png, logo.svg, etc.) */}
          <div className="relative w-full h-full flex-shrink-0">
            <Image
              src="/logo.png"
              alt="Havens Hub Logo"
              fill
              className="object-contain p-2"
              priority
            />
          </div>
        </div>
        <nav className="flex-1 px-4 py-6 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center px-4 py-3 rounded-lg transition-colors ${
                  active
                    ? 'text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
                style={active ? { backgroundColor: '#ED2725' } : {}}
              >
                <Icon className="w-5 h-5 mr-3" />
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="px-4 pb-6">
          <button
            onClick={handleLogout}
            className="w-full flex items-center px-4 py-3 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <LogOut className="w-5 h-5 mr-3" />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t z-50" style={{ borderColor: '#e5e5e5' }}>
        <div className="flex justify-around items-center h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center flex-1 h-full transition-colors`}
                style={active ? { color: '#ED2725' } : { color: '#2f2f2f' }}
              >
                <Icon className="w-6 h-6 mb-1" />
                <span className="text-xs font-medium">{item.label}</span>
              </Link>
            );
          })}
          <button
            onClick={handleLogout}
            className="flex flex-col items-center justify-center flex-1 h-full transition-colors"
            style={{ color: '#2f2f2f' }}
          >
            <LogOut className="w-6 h-6 mb-1" />
            <span className="text-xs font-medium">Logout</span>
          </button>
        </div>
      </nav>
    </>
  );
}
