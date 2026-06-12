'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, Search, X, ChevronLeft, ChevronRight, RefreshCw, UserPlus } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import type { User, UserRole } from '@/lib/types';

type SortColumn = 'email' | 'fullName' | 'role' | 'isActive';
type SortDirection = 'asc' | 'desc' | null;

export default function UsersTable() {
  const searchParams = useSearchParams();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortColumn, setSortColumn] = useState<SortColumn | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [editingRoleUserId, setEditingRoleUserId] = useState<string | null>(null);
  const [roleDraft, setRoleDraft] = useState<UserRole>('user');
  const [roleUpdateError, setRoleUpdateError] = useState<string | null>(null);
  const [roleSavingUserId, setRoleSavingUserId] = useState<string | null>(null);
  const itemsPerPage = 10;

  // Form state
  const [newUser, setNewUser] = useState({
    email: '',
    fullName: '',
    role: 'user' as UserRole,
    phone: '',
    isActive: true,
    password: '', // Optional - if not provided, will generate temporary password
  });

  // Fetch users from API
  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const timestamp = new Date().getTime();
      const response = await fetch(`/api/users?t=${timestamp}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to fetch users');
      }
      const data = await response.json();
      console.log('Fetched users:', data.length);
      setUsers(data);
      setError(null);
    } catch (err) {
      console.error('Error fetching users:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to load users. Please try again later.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const refreshParam = searchParams.get('refresh');
    if (refreshParam) {
      setTimeout(() => {
        fetchUsers();
      }, 300);
    } else {
      fetchUsers();
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchUsers();
      }
    };

    const handleFocus = () => {
      fetchUsers();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchUsers, searchParams]);

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else if (sortDirection === 'desc') {
        setSortColumn(null);
        setSortDirection(null);
      }
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const filteredAndSortedUsers = useMemo(() => {
    let filtered = [...users];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = users.filter((user) => {
        const emailMatch = user.email.toLowerCase().includes(query);
        const nameMatch = user.fullName?.toLowerCase().includes(query) || false;
        const roleMatch = user.role.toLowerCase().includes(query);
        return emailMatch || nameMatch || roleMatch;
      });
    }

    if (!sortColumn || !sortDirection) {
      return filtered;
    }

    const sorted = [...filtered].sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortColumn) {
        case 'email':
          aValue = a.email.toLowerCase();
          bValue = b.email.toLowerCase();
          break;
        case 'fullName':
          aValue = (a.fullName || '').toLowerCase();
          bValue = (b.fullName || '').toLowerCase();
          break;
        case 'role':
          aValue = a.role.toLowerCase();
          bValue = b.role.toLowerCase();
          break;
        case 'isActive':
          aValue = a.isActive ? 1 : 0;
          bValue = b.isActive ? 1 : 0;
          break;
        default:
          return 0;
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return sorted;
  }, [users, sortColumn, sortDirection, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const totalPages = Math.ceil(filteredAndSortedUsers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedUsers = filteredAndSortedUsers.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handlePrevious = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const getSortIcon = (column: SortColumn) => {
    if (sortColumn !== column) {
      return <ArrowUpDown className="w-4 h-4 ml-1 inline-block opacity-50" />;
    }
    if (sortDirection === 'asc') {
      return <ArrowUp className="w-4 h-4 ml-1 inline-block" style={{ color: '#ED2725' }} />;
    }
    if (sortDirection === 'desc') {
      return <ArrowDown className="w-4 h-4 ml-1 inline-block" style={{ color: '#ED2725' }} />;
    }
    return <ArrowUpDown className="w-4 h-4 ml-1 inline-block opacity-50" />;
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin':
        return '#ED2725';
      case 'manager':
        return '#2f2f2f';
      case 'technician':
        return '#c53030';
      default:
        return '#e5e5e5';
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(false);

    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newUser),
      });

      // Check if response is JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error('Non-JSON response:', text);
        throw new Error('Server returned an error page. Check server logs and ensure SUPABASE_SERVICE_ROLE_KEY is set.');
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create user');
      }

      // Check if temporary password was generated
      const hasTempPassword = data.temporaryPassword;
      
      setSubmitSuccess(true);
      
      // Show temporary password if generated
      if (hasTempPassword) {
        alert(`User created successfully!\n\nTemporary Password: ${data.temporaryPassword}\n\nPlease share this with the user. They should change it on first login.`);
      }

      setNewUser({
        email: '',
        fullName: '',
        role: 'user',
        phone: '',
        isActive: true,
        password: '',
      });

      // Refresh users list
      setTimeout(() => {
        fetchUsers();
        setShowAddUserModal(false);
        setSubmitSuccess(false);
      }, 1000);
    } catch (error) {
      console.error('Error creating user:', error);
      setSubmitError(error instanceof Error ? error.message : 'Failed to create user');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartRoleEdit = (user: User) => {
    setEditingRoleUserId(user.id);
    setRoleDraft(user.role);
    setRoleUpdateError(null);
  };

  const handleCancelRoleEdit = () => {
    setEditingRoleUserId(null);
    setRoleUpdateError(null);
  };

  const handleSaveRole = async (user: User) => {
    try {
      setRoleSavingUserId(user.id);
      setRoleUpdateError(null);

      const response = await fetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: roleDraft }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update role');
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, role: roleDraft } : u))
      );
      setEditingRoleUserId(null);
    } catch (error) {
      setRoleUpdateError(
        error instanceof Error ? error.message : 'Failed to update role'
      );
    } finally {
      setRoleSavingUserId(null);
    }
  };

  return (
    <div className="w-full bg-white rounded-lg shadow-md border overflow-hidden" style={{ borderColor: '#e5e5e5' }}>
      <div className="px-4 md:px-6 py-3 md:py-4 border-b" style={{ borderColor: '#e5e5e5' }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg md:text-xl font-semibold" style={{ color: '#2f2f2f' }}>Users</h2>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                fetchUsers();
              }}
              disabled={loading}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Refresh user list"
              type="button"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} style={{ color: '#2f2f2f' }} />
            </button>
            <button
              onClick={() => setShowAddUserModal(true)}
              className="p-2 rounded-lg hover:opacity-90 transition-opacity"
              style={{ backgroundColor: '#ED2725', color: 'white' }}
              title="Add new user"
              type="button"
            >
              <UserPlus className="w-4 h-4" />
            </button>
          </div>
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4" style={{ color: '#2f2f2f', opacity: 0.5 }} />
            <input
              type="text"
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-offset-0"
              style={{
                borderColor: '#e5e5e5',
                color: '#171717',
              }}
              onFocus={(e) => {
                e.target.style.borderColor = '#ED2725';
                e.target.style.boxShadow = '0 0 0 2px rgba(237, 39, 37, 0.1)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#e5e5e5';
                e.target.style.boxShadow = 'none';
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        {searchQuery && (
          <p className="text-sm mt-2" style={{ color: '#2f2f2f', opacity: 0.7 }}>
            Showing {filteredAndSortedUsers.length} of {users.length} users
          </p>
        )}
        {error && (
          <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm font-semibold" style={{ color: '#ED2725' }}>
              Error: {error}
            </p>
          </div>
        )}
        {roleUpdateError && (
          <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm font-semibold" style={{ color: '#ED2725' }}>
              Role Update Error: {roleUpdateError}
            </p>
          </div>
        )}
      </div>
      <div className="overflow-x-auto -mx-4 md:mx-0">
        <table className="w-full min-w-[800px]">
          <thead style={{ backgroundColor: '#f5f5f5' }}>
            <tr>
              <th
                className="px-4 md:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-gray-200 transition-colors select-none"
                style={{ color: '#2f2f2f' }}
                onClick={() => handleSort('email')}
              >
                <span className="flex items-center">
                  Email
                  {getSortIcon('email')}
                </span>
              </th>
              <th
                className="px-4 md:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-gray-200 transition-colors select-none"
                style={{ color: '#2f2f2f' }}
                onClick={() => handleSort('fullName')}
              >
                <span className="flex items-center">
                  Name
                  {getSortIcon('fullName')}
                </span>
              </th>
              <th
                className="px-4 md:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-gray-200 transition-colors select-none"
                style={{ color: '#2f2f2f' }}
                onClick={() => handleSort('role')}
              >
                <span className="flex items-center">
                  Role
                  {getSortIcon('role')}
                </span>
              </th>
              <th
                className="px-4 md:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-gray-200 transition-colors select-none"
                style={{ color: '#2f2f2f' }}
                onClick={() => handleSort('isActive')}
              >
                <span className="flex items-center">
                  Status
                  {getSortIcon('isActive')}
                </span>
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y" style={{ borderColor: '#e5e5e5' }}>
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 md:px-6 py-8 text-center text-sm" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                  Loading users...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 md:px-6 py-8 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <p className="text-sm font-semibold" style={{ color: '#2f2f2f' }}>
                      No users found
                    </p>
                  </div>
                </td>
              </tr>
            ) : filteredAndSortedUsers.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 md:px-6 py-8 text-center text-sm" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                  No users found matching your search.
                </td>
              </tr>
            ) : (
              paginatedUsers.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-sm font-medium" style={{ color: '#2f2f2f' }}>
                    {user.email}
                  </td>
                  <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-sm" style={{ color: '#2f2f2f' }}>
                    {user.fullName || '-'}
                  </td>
                  <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap">
                    {editingRoleUserId === user.id ? (
                      <div className="flex items-center gap-2">
                        <select
                          value={roleDraft}
                          onChange={(e) => setRoleDraft(e.target.value as UserRole)}
                          className="px-2 py-1 border rounded text-xs"
                          style={{ borderColor: '#e5e5e5', color: '#171717' }}
                        >
                          <option value="user">User</option>
                          <option value="technician">Technician</option>
                          <option value="manager">Manager</option>
                          <option value="admin">Admin</option>
                        </select>
                        <button
                          onClick={() => handleSaveRole(user)}
                          disabled={roleSavingUserId === user.id}
                          className="px-2 py-1 text-xs rounded text-white disabled:opacity-50"
                          style={{ backgroundColor: '#ED2725' }}
                        >
                          {roleSavingUserId === user.id ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          onClick={handleCancelRoleEdit}
                          className="px-2 py-1 text-xs rounded border"
                          style={{ borderColor: '#e5e5e5', color: '#171717' }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-flex items-center px-2 py-0.5 md:px-2.5 md:py-0.5 rounded-full text-xs font-medium text-white capitalize"
                          style={{
                            backgroundColor: getRoleBadgeColor(user.role),
                          }}
                        >
                          {user.role}
                        </span>
                        <button
                          onClick={() => handleStartRoleEdit(user)}
                          className="px-2 py-1 text-xs rounded border"
                          style={{ borderColor: '#e5e5e5', color: '#171717' }}
                        >
                          Edit
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap">
                    <span
                      className="inline-flex items-center px-2 py-0.5 md:px-2.5 md:py-0.5 rounded-full text-xs font-medium"
                      style={{
                        backgroundColor: user.isActive ? '#d4edda' : '#f8d7da',
                        color: user.isActive ? '#155724' : '#721c24',
                      }}
                    >
                      {user.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-4 md:px-6 py-4 border-t flex flex-col sm:flex-row items-center justify-between gap-4" style={{ borderColor: '#e5e5e5' }}>
          <div className="text-sm" style={{ color: '#2f2f2f' }}>
            {searchQuery ? (
              <>Showing {startIndex + 1} to {Math.min(endIndex, filteredAndSortedUsers.length)} of {filteredAndSortedUsers.length} filtered users (Total: {users.length})</>
            ) : (
              <>Showing {startIndex + 1} to {Math.min(endIndex, filteredAndSortedUsers.length)} of {users.length} users</>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrevious}
              disabled={currentPage === 1}
              className="p-2 rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                borderColor: '#e5e5e5',
                color: currentPage === 1 ? '#9ca3af' : '#2f2f2f',
              }}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                if (
                  page === 1 ||
                  page === totalPages ||
                  (page >= currentPage - 1 && page <= currentPage + 1)
                ) {
                  return (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                        currentPage === page ? 'text-white' : ''
                      }`}
                      style={{
                        backgroundColor: currentPage === page ? '#ED2725' : 'transparent',
                        color: currentPage === page ? 'white' : '#2f2f2f',
                        border: currentPage === page ? 'none' : '1px solid #e5e5e5',
                      }}
                    >
                      {page}
                    </button>
                  );
                } else if (page === currentPage - 2 || page === currentPage + 2) {
                  return <span key={page} className="px-2" style={{ color: '#2f2f2f' }}>...</span>;
                }
                return null;
              })}
            </div>

            <button
              onClick={handleNext}
              disabled={currentPage === totalPages}
              className="p-2 rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                borderColor: '#e5e5e5',
                color: currentPage === totalPages ? '#9ca3af' : '#2f2f2f',
              }}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {showAddUserModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto" style={{ borderColor: '#e5e5e5' }}>
            <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: '#e5e5e5' }}>
              <h3 className="text-lg font-semibold" style={{ color: '#2f2f2f' }}>Add New User</h3>
              <button
                onClick={() => {
                  setShowAddUserModal(false);
                  setSubmitError(null);
                  setSubmitSuccess(false);
                  setNewUser({
                    email: '',
                    fullName: '',
                    role: 'user',
                    phone: '',
                    isActive: true,
                    password: '',
                  });
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddUser} className="px-6 py-4">
              {submitSuccess && (
                <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-sm text-green-800">User created successfully!</p>
                </div>
              )}

              {submitError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-800">{submitError}</p>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2"
                    style={{
                      borderColor: '#e5e5e5',
                      color: '#171717',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#ED2725';
                      e.target.style.boxShadow = '0 0 0 2px rgba(237, 39, 37, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#e5e5e5';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={newUser.fullName}
                    onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2"
                    style={{
                      borderColor: '#e5e5e5',
                      color: '#171717',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#ED2725';
                      e.target.style.boxShadow = '0 0 0 2px rgba(237, 39, 37, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#e5e5e5';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
                    Role <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2"
                    style={{
                      borderColor: '#e5e5e5',
                      color: '#171717',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#ED2725';
                      e.target.style.boxShadow = '0 0 0 2px rgba(237, 39, 37, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#e5e5e5';
                      e.target.style.boxShadow = 'none';
                    }}
                  >
                    <option value="user">User</option>
                    <option value="technician">Technician</option>
                    <option value="manager">Manager</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={newUser.phone}
                    onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2"
                    style={{
                      borderColor: '#e5e5e5',
                      color: '#171717',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#ED2725';
                      e.target.style.boxShadow = '0 0 0 2px rgba(237, 39, 37, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#e5e5e5';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
                    Password <span className="text-xs text-gray-500">(optional - will generate if left blank)</span>
                  </label>
                  <input
                    type="password"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    placeholder="Leave blank to generate temporary password"
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2"
                    style={{
                      borderColor: '#e5e5e5',
                      color: '#171717',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#ED2725';
                      e.target.style.boxShadow = '0 0 0 2px rgba(237, 39, 37, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#e5e5e5';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="isActive"
                    checked={newUser.isActive}
                    onChange={(e) => setNewUser({ ...newUser, isActive: e.target.checked })}
                    className="w-4 h-4 rounded"
                    style={{ accentColor: '#ED2725' }}
                  />
                  <label htmlFor="isActive" className="ml-2 text-sm" style={{ color: '#2f2f2f' }}>
                    Active
                  </label>
                </div>
              </div>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddUserModal(false);
                    setSubmitError(null);
                    setSubmitSuccess(false);
                    setNewUser({
                      email: '',
                      fullName: '',
                      role: 'user',
                      phone: '',
                      isActive: true,
                      password: '',
                    });
                  }}
                  className="flex-1 py-2 px-4 rounded-lg font-semibold text-sm border transition-colors hover:opacity-90"
                  style={{
                    backgroundColor: 'white',
                    color: '#2f2f2f',
                    borderColor: '#e5e5e5',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2 px-4 rounded-lg font-semibold text-sm text-white transition-colors hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: '#ED2725',
                  }}
                >
                  {isSubmitting ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
