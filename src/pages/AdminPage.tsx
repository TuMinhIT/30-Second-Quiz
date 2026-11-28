import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Check,
  ExternalLink,
  FileText,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import {
  createUserByName,
  deleteQuizSessionByAdmin,
  deleteUserByAdmin,
  getAllUsers,
  getRecentQuizSessions,
  reassignQuestionSetOwner,
  updateUserProfileByAdmin,
} from '@/services/adminService';
import {
  deleteQuestionSet,
  getQuestionSets,
  updateQuestionSetMeta,
} from '@/services/questionService';
import { useAuthStore } from '@/store/authStore';
import type { QuestionSet, QuizSession, UserProfile } from '@/types';

type AdminTab = 'sets' | 'users' | 'sessions';

interface SetEditDraft {
  name: string;
  description: string;
  ownerId: string;
}

export function AdminPage() {
  const currentUser = useAuthStore((s) => s.user);

  const [activeTab, setActiveTab] = useState<AdminTab>('sets');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [sets, setSets] = useState<QuestionSet[]>([]);
  const [sessions, setSessions] = useState<QuizSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [setKeyword, setSetKeyword] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('ALL');
  const [userKeyword, setUserKeyword] = useState('');
  const [sessionKeyword, setSessionKeyword] = useState('');

  // Inline edits & confirmations
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [setDraft, setSetDraft] = useState<SetEditDraft>({
    name: '',
    description: '',
    ownerId: '',
  });
  const [confirmDeleteSetId, setConfirmDeleteSetId] = useState<string | null>(
    null
  );

  const [newUserName, setNewUserName] = useState('');
  const [addingUser, setAddingUser] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userNameDraft, setUserNameDraft] = useState('');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(
    null
  );
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<
    string | null
  >(null);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [loadedUsers, loadedSets, loadedSessions] = await Promise.all([
        getAllUsers(),
        getQuestionSets(),
        getRecentQuizSessions(100),
      ]);
      setUsers(loadedUsers);
      setSets(loadedSets);
      setSessions(loadedSessions);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể tải dữ liệu quản trị từ Firebase.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  // Gộp cả các ownerId có tài liệu nhưng chưa có bản ghi trong collection users
  const mergedUsers = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of users) {
      map.set(u.uid, u);
    }
    for (const s of sets) {
      if (s.ownerId && !map.has(s.ownerId)) {
        map.set(s.ownerId, {
          uid: s.ownerId,
          displayName:
            s.ownerId === 'guest' ? 'Khách (mặc định)' : s.ownerId,
          email: null,
          photoURL: null,
          role: 'user',
        });
      }
    }
    return Array.from(map.values());
  }, [users, sets]);

  const userNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of mergedUsers) {
      map.set(u.uid, u.displayName ?? u.email ?? u.uid);
    }
    return map;
  }, [mergedUsers]);

  const setCountByOwner = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sets) {
      counts.set(s.ownerId, (counts.get(s.ownerId) ?? 0) + 1);
    }
    return counts;
  }, [sets]);

  const sessionCountByUser = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sess of sessions) {
      counts.set(sess.userId, (counts.get(sess.userId) ?? 0) + 1);
    }
    return counts;
  }, [sessions]);

  const totalQuestionsCount = useMemo(
    () => sets.reduce((sum, s) => sum + s.totalQuestions, 0),
    [sets]
  );

  const filteredSets = useMemo(() => {
    const kw = setKeyword.trim().toLowerCase();
    return sets.filter((s) => {
      if (ownerFilter !== 'ALL' && s.ownerId !== ownerFilter) return false;
      if (!kw) return true;
      const ownerLabel = (userNameMap.get(s.ownerId) ?? s.ownerId).toLowerCase();
      return (
        s.name.toLowerCase().includes(kw) ||
        (s.description ?? '').toLowerCase().includes(kw) ||
        s.ownerId.toLowerCase().includes(kw) ||
        ownerLabel.includes(kw)
      );
    });
  }, [sets, setKeyword, ownerFilter, userNameMap]);

  const filteredUsers = useMemo(() => {
    const kw = userKeyword.trim().toLowerCase();
    if (!kw) return mergedUsers;
    return mergedUsers.filter(
      (u) =>
        (u.displayName ?? '').toLowerCase().includes(kw) ||
        u.uid.toLowerCase().includes(kw) ||
        (u.email ?? '').toLowerCase().includes(kw)
    );
  }, [mergedUsers, userKeyword]);

  const filteredSessions = useMemo(() => {
    const kw = sessionKeyword.trim().toLowerCase();
    if (!kw) return sessions;
    return sessions.filter((sess) => {
      const uName = (userNameMap.get(sess.userId) ?? sess.userId).toLowerCase();
      return (
        sess.setName.toLowerCase().includes(kw) ||
        sess.userId.toLowerCase().includes(kw) ||
        uName.includes(kw)
      );
    });
  }, [sessions, sessionKeyword, userNameMap]);

  const handleStartEditSet = (s: QuestionSet) => {
    setEditingSetId(s.id);
    setSetDraft({
      name: s.name,
      description: s.description ?? '',
      ownerId: s.ownerId,
    });
    setConfirmDeleteSetId(null);
  };

  const handleSaveSet = async (setItem: QuestionSet) => {
    if (!setDraft.name.trim() || !setDraft.ownerId.trim()) return;
    setBusyId(setItem.id);
    setError(null);
    setNotice(null);
    try {
      await updateQuestionSetMeta(setItem.id, {
        name: setDraft.name.trim(),
        description: setDraft.description.trim(),
      });
      if (setDraft.ownerId.trim() !== setItem.ownerId) {
        await reassignQuestionSetOwner(setItem.id, setDraft.ownerId.trim());
      }
      setSets((prev) =>
        prev.map((s) =>
          s.id === setItem.id
            ? {
                ...s,
                name: setDraft.name.trim(),
                description: setDraft.description.trim() || undefined,
                ownerId: setDraft.ownerId.trim(),
              }
            : s
        )
      );
      setEditingSetId(null);
      setNotice(`Đã cập nhật tài liệu "${setDraft.name.trim()}".`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể cập nhật tài liệu.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSet = async (setItem: QuestionSet) => {
    setBusyId(setItem.id);
    setError(null);
    setNotice(null);
    try {
      await deleteQuestionSet(setItem.id);
      setSets((prev) => prev.filter((s) => s.id !== setItem.id));
      setConfirmDeleteSetId(null);
      setNotice(`Đã xóa bộ đề "${setItem.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa bộ đề.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateUser = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (newUserName.trim().length < 2) return;
    setAddingUser(true);
    setError(null);
    setNotice(null);
    try {
      const created = await createUserByName(newUserName);
      setUsers((prev) => {
        const exists = prev.some((u) => u.uid === created.uid);
        return exists
          ? prev.map((u) => (u.uid === created.uid ? created : u))
          : [created, ...prev];
      });
      setNewUserName('');
      setNotice(`Đã tạo/cập nhật người dùng "${created.displayName}".`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể tạo người dùng mới.'
      );
    } finally {
      setAddingUser(false);
    }
  };

  const handleSaveUser = async (u: UserProfile) => {
    if (userNameDraft.trim().length < 2) return;
    setBusyId(u.uid);
    setError(null);
    setNotice(null);
    try {
      await updateUserProfileByAdmin(u.uid, {
        displayName: userNameDraft.trim(),
        role: u.role,
      });
      setUsers((prev) => {
        const exists = prev.some((item) => item.uid === u.uid);
        if (!exists) {
          return [{ ...u, displayName: userNameDraft.trim() }, ...prev];
        }
        return prev.map((item) =>
          item.uid === u.uid
            ? { ...item, displayName: userNameDraft.trim() }
            : item
        );
      });
      setEditingUserId(null);
      setNotice(`Đã cập nhật tên người dùng thành "${userNameDraft.trim()}".`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể cập nhật người dùng.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (uid: string, deleteTheirSets: boolean) => {
    setBusyId(uid);
    setError(null);
    setNotice(null);
    try {
      await deleteUserByAdmin(uid, deleteTheirSets);
      setUsers((prev) => prev.filter((u) => u.uid !== uid));
      if (deleteTheirSets) {
        setSets((prev) => prev.filter((s) => s.ownerId !== uid));
      }
      setConfirmDeleteUserId(null);
      setNotice(
        deleteTheirSets
          ? `Đã xóa người dùng và toàn bộ tài liệu của "${uid}".`
          : `Đã xóa hồ sơ người dùng "${uid}".`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể xóa người dùng.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    setBusyId(sessionId);
    setError(null);
    setNotice(null);
    try {
      await deleteQuizSessionByAdmin(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setConfirmDeleteSessionId(null);
      setNotice('Đã xóa bản ghi lịch sử làm bài.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể xóa lịch sử làm bài.'
      );
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <Spinner label="Đang tải bảng điều khiển Admin..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary-600" />
            <h1 className="text-2xl font-bold text-slate-900">
              Bảng quản trị Admin
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Quản lý toàn bộ tài khoản người dùng, bộ đề tài liệu và lịch sử làm
            bài trên hệ thống.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadAllData()}
          >
            <RefreshCw className="h-4 w-4" />
            Làm mới
          </Button>
          <Link to="/upload">
            <Button size="sm">
              <Upload className="h-4 w-4" />
              Thêm tài liệu mới
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs font-medium text-slate-500">Tổng người dùng</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {mergedUsers.length}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500">
            Tổng bộ đề tài liệu
          </p>
          <p className="mt-1 text-2xl font-bold text-primary-600">
            {sets.length}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500">Tổng số câu hỏi</p>
          <p className="mt-1 text-2xl font-bold text-success-600">
            {totalQuestionsCount}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500">
            Lượt thi gần nhất
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {sessions.length}
          </p>
        </Card>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <Button
          variant={activeTab === 'sets' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('sets')}
        >
          <BookOpen className="h-4 w-4" />
          Quản lý tài liệu ({sets.length})
        </Button>
        <Button
          variant={activeTab === 'users' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('users')}
        >
          <Users className="h-4 w-4" />
          Quản lý người dùng ({mergedUsers.length})
        </Button>
        <Button
          variant={activeTab === 'sessions' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('sessions')}
        >
          <History className="h-4 w-4" />
          Lịch sử làm bài ({sessions.length})
        </Button>
      </div>

      {activeTab === 'sets' && (
        <div className="space-y-4">
          <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={setKeyword}
                onChange={(e) => setSetKeyword(e.target.value)}
                placeholder="Tìm theo tên bộ đề, mô tả hoặc tên chủ sở hữu..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none"
              />
            </div>
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ALL">Tất cả chủ sở hữu ({sets.length})</option>
              {mergedUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.displayName ?? u.uid} ({setCountByOwner.get(u.uid) ?? 0})
                </option>
              ))}
            </select>
          </Card>

          {filteredSets.length === 0 ? (
            <Card className="py-10 text-center text-sm text-slate-500">
              Không có tài liệu nào khớp bộ lọc.
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredSets.map((setItem) => {
                const isEditing = editingSetId === setItem.id;
                const isBusy = busyId === setItem.id;
                const isConfirming = confirmDeleteSetId === setItem.id;
                const ownerLabel =
                  userNameMap.get(setItem.ownerId) ?? setItem.ownerId;

                return (
                  <Card key={setItem.id} className="space-y-3 p-4">
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Badge variant="primary">Chỉnh sửa tài liệu</Badge>
                          <button
                            type="button"
                            onClick={() => setEditingSetId(null)}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                              Tên bộ đề *
                            </label>
                            <input
                              type="text"
                              value={setDraft.name}
                              onChange={(e) =>
                                setSetDraft((prev) => ({
                                  ...prev,
                                  name: e.target.value,
                                }))
                              }
                              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                              Chủ sở hữu (gán cho user)
                            </label>
                            <select
                              value={setDraft.ownerId}
                              onChange={(e) =>
                                setSetDraft((prev) => ({
                                  ...prev,
                                  ownerId: e.target.value,
                                }))
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                            >
                              {mergedUsers.map((u) => (
                                <option key={u.uid} value={u.uid}>
                                  {u.displayName ?? u.uid} ({u.uid})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">
                            Mô tả
                          </label>
                          <input
                            type="text"
                            value={setDraft.description}
                            onChange={(e) =>
                              setSetDraft((prev) => ({
                                ...prev,
                                description: e.target.value,
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                          />
                        </div>

                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingSetId(null)}
                          >
                            Hủy
                          </Button>
                          <Button
                            size="sm"
                            loading={isBusy}
                            disabled={!setDraft.name.trim()}
                            onClick={() => void handleSaveSet(setItem)}
                          >
                            <Check className="h-4 w-4" />
                            Lưu thay đổi
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <FileText className="h-4 w-4 text-primary-600" />
                            <h2 className="text-base font-bold text-slate-900">
                              {setItem.name}
                            </h2>
                            <Badge variant="primary">
                              {setItem.totalQuestions} câu
                            </Badge>
                          </div>
                          {setItem.description && (
                            <p className="text-xs text-slate-600">
                              {setItem.description}
                            </p>
                          )}
                          <p className="text-xs text-slate-500">
                            Chủ sở hữu: <strong>{ownerLabel}</strong> (
                            <code>{setItem.ownerId}</code>) • Cập nhật:{' '}
                            {setItem.updatedAt
                              ?.toDate()
                              .toLocaleString('vi-VN') ?? '—'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Link to={`/sets/${setItem.id}?tab=edit`}>
                            <Button variant="outline" size="sm">
                              <Pencil className="h-3.5 w-3.5" />
                              Sửa câu hỏi
                            </Button>
                          </Link>
                          <Link to={`/sets/${setItem.id}`}>
                            <Button variant="outline" size="sm">
                              <ExternalLink className="h-3.5 w-3.5" />
                              Mở đề
                            </Button>
                          </Link>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleStartEditSet(setItem)}
                          >
                            Đổi tên / Chuyển user
                          </Button>
                          {isConfirming ? (
                            <div className="flex items-center gap-1">
                              <Button
                                variant="danger"
                                size="sm"
                                loading={isBusy}
                                onClick={() => void handleDeleteSet(setItem)}
                              >
                                Xác nhận xóa
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setConfirmDeleteSetId(null)}
                              >
                                Hủy
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDeleteSetId(setItem.id)}
                              title="Xóa tài liệu"
                            >
                              <Trash2 className="h-4 w-4 text-danger-600" />
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={userKeyword}
                  onChange={(e) => setUserKeyword(e.target.value)}
                  placeholder="Tìm user theo tên, UID hoặc email..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none"
                />
              </div>
            </Card>

            <Card className="p-4">
              <form
                onSubmit={handleCreateUser}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Thêm nhanh user mới theo tên..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
                />
                <Button
                  type="submit"
                  size="sm"
                  loading={addingUser}
                  disabled={newUserName.trim().length < 2}
                >
                  <Plus className="h-4 w-4" />
                  Tạo user
                </Button>
              </form>
            </Card>
          </div>

          {filteredUsers.length === 0 ? (
            <Card className="py-10 text-center text-sm text-slate-500">
              Không tìm thấy người dùng nào.
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredUsers.map((u) => {
                const isSelf = currentUser?.uid === u.uid;
                const isEditing = editingUserId === u.uid;
                const isBusy = busyId === u.uid;
                const isConfirming = confirmDeleteUserId === u.uid;
                const ownedSetsCount = setCountByOwner.get(u.uid) ?? 0;
                const userSessionsCount = sessionCountByUser.get(u.uid) ?? 0;

                return (
                  <Card key={u.uid} className="space-y-3 p-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        {isEditing ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={userNameDraft}
                              onChange={(e) => setUserNameDraft(e.target.value)}
                              className="rounded-lg border border-slate-300 px-3 py-1 text-sm"
                            />
                            <Button
                              size="sm"
                              loading={isBusy}
                              disabled={userNameDraft.trim().length < 2}
                              onClick={() => void handleSaveUser(u)}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Lưu
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingUserId(null)}
                            >
                              Hủy
                            </Button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-bold text-slate-900">
                              {u.displayName ?? u.uid}
                            </h2>
                            <Badge
                              variant={
                                u.role === 'admin' ? 'primary' : 'default'
                              }
                            >
                              {u.role === 'admin' ? 'Admin' : 'User'}
                            </Badge>
                            {isSelf && <Badge variant="success">Bạn</Badge>}
                          </div>
                        )}

                        <p className="text-xs text-slate-500">
                          UID: <code>{u.uid}</code>
                          {u.email ? ` • Email: ${u.email}` : ''}
                        </p>
                        <p className="text-xs text-slate-600">
                          Bộ đề sở hữu: <strong>{ownedSetsCount}</strong> • Lượt
                          làm bài (gần nhất):{' '}
                          <strong>{userSessionsCount}</strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setOwnerFilter(u.uid);
                            setActiveTab('sets');
                          }}
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          Xem tài liệu ({ownedSetsCount})
                        </Button>

                        {!isEditing && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingUserId(u.uid);
                              setUserNameDraft(u.displayName ?? u.uid);
                              setConfirmDeleteUserId(null);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Đổi tên
                          </Button>
                        )}

                        {!isSelf && (
                          <>
                            {isConfirming ? (
                              <div className="flex flex-wrap items-center gap-1">
                                <Button
                                  variant="danger"
                                  size="sm"
                                  loading={isBusy}
                                  onClick={() =>
                                    void handleDeleteUser(u.uid, false)
                                  }
                                >
                                  Xóa user
                                </Button>
                                {ownedSetsCount > 0 && (
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    loading={isBusy}
                                    onClick={() =>
                                      void handleDeleteUser(u.uid, true)
                                    }
                                  >
                                    Xóa user + {ownedSetsCount} tài liệu
                                  </Button>
                                )}
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                >
                                  Hủy
                                </Button>
                              </div>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setConfirmDeleteUserId(u.uid)}
                                title="Xóa user"
                              >
                                <Trash2 className="h-4 w-4 text-danger-600" />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'sessions' && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={sessionKeyword}
                onChange={(e) => setSessionKeyword(e.target.value)}
                placeholder="Tìm lịch sử theo tên bộ đề hoặc tên user..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none"
              />
            </div>
          </Card>

          {filteredSessions.length === 0 ? (
            <Card className="py-10 text-center text-sm text-slate-500">
              Chưa có lịch sử làm bài nào khớp từ khóa.
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredSessions.map((sess) => {
                const isBusy = busyId === sess.id;
                const isConfirming = confirmDeleteSessionId === sess.id;
                const userLabel =
                  userNameMap.get(sess.userId) ?? sess.userId;

                return (
                  <Card
                    key={sess.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        {sess.setName}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Người làm: <strong>{userLabel}</strong> • Thời gian:{' '}
                        {sess.duration}s •{' '}
                        {sess.completedAt?.toDate().toLocaleString('vi-VN') ??
                          ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          sess.percentage >= 80
                            ? 'success'
                            : sess.percentage >= 50
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {sess.score}/{sess.totalQuestions} ({sess.percentage}%)
                      </Badge>
                      <Link to={`/result/${sess.id}`}>
                        <Button variant="outline" size="sm">
                          Xem chi tiết
                        </Button>
                      </Link>
                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="danger"
                            size="sm"
                            loading={isBusy}
                            onClick={() => void handleDeleteSession(sess.id)}
                          >
                            Xóa
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setConfirmDeleteSessionId(null)}
                          >
                            Hủy
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeleteSessionId(sess.id)}
                          title="Xóa bản ghi lịch sử"
                        >
                          <Trash2 className="h-4 w-4 text-slate-400 hover:text-danger-600" />
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
