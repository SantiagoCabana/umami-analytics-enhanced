import { beforeEach, describe, expect, test, vi } from 'vitest';
import { getUserByUsername, updateUser } from './user';

const { findUniqueMock, findRole, update, deleteKeys, lock } = vi.hoisted(() => ({
  findUniqueMock: vi.fn(),
  findRole: vi.fn(),
  update: vi.fn(),
  deleteKeys: vi.fn(),
  lock: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  default: {
    client: {
      $transaction: (fn: (tx: any) => unknown) =>
        fn({
          $queryRaw: lock,
          user: { findUniqueOrThrow: findRole, update },
          apiKey: { deleteMany: deleteKeys },
        }),
      user: {
        findUnique: findUniqueMock,
      },
    },
  },
}));

describe('getUserByUsername', () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
    findUniqueMock.mockResolvedValue(null);
  });

  test('normalizes usernames to lowercase before lookup', async () => {
    await getUserByUsername('KaKi87', { includePassword: true });

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: {
        username: 'kaki87',
        deletedAt: null,
      },
      select: {
        id: true,
        username: true,
        password: true,
        role: true,
        createdAt: true,
        twoFactorRequired: true,
      },
    });
  });

  test('can include deleted users while still lowercasing the username', async () => {
    await getUserByUsername('KaKi87', { showDeleted: true });

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: {
        username: 'kaki87',
      },
      select: {
        id: true,
        username: true,
        password: false,
        role: true,
        createdAt: true,
        twoFactorRequired: true,
      },
    });
  });
});

describe('role changes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findRole.mockResolvedValue({ role: 'user' });
    update.mockResolvedValue({ id: 'user-1' });
  });

  test('keeps MCP keys on a role change', async () => {
    await updateUser('user-1', { role: 'admin' });
    expect(deleteKeys).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ data: { role: 'admin' } }));
  });

  test('keeps keys when the role is unchanged', async () => {
    await updateUser('user-1', { role: 'user' });
    expect(deleteKeys).not.toHaveBeenCalled();
  });
});
