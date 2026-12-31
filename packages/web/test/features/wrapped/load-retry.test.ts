import { describe, expect, it, vi } from 'vitest';
import { loadRetrying } from '../../../src/features/wrapped/load-retry';

describe('a design whose chunk does not download', () => {
  it('is asked for once more', async () => {
    const load = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue('design');
    await expect(loadRetrying(load)).resolves.toBe('design');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('fails after the second try, so that the view can say so', async () => {
    const load = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(loadRetrying(load)).rejects.toThrow('Failed to fetch');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('is asked for only once when it arrives', async () => {
    const load = vi.fn().mockResolvedValue('design');
    await loadRetrying(load);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
