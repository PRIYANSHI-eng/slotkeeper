import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

/**
 * On the hosted demo one server sends both the API and the built website.
 * These tests use a temporary folder that stands in for client/dist.
 * No database is needed: none of these requests reaches a route that uses it.
 */

let clientDir: string;

beforeAll(() => {
  clientDir = fs.mkdtempSync(path.join(os.tmpdir(), 'slotkeeper-client-'));
  fs.writeFileSync(path.join(clientDir, 'index.html'), '<title>SlotKeeper test page</title>');
  fs.writeFileSync(path.join(clientDir, 'app.js'), 'console.log("app");');
});

afterAll(() => {
  fs.rmSync(clientDir, { recursive: true, force: true });
});

describe('serving the built website', () => {
  it('sends a file that exists', async () => {
    const response = await request(createApp({ clientDir })).get('/app.js');

    expect(response.status).toBe(200);
    expect(response.text).toContain('console.log');
  });

  it('sends index.html for a page address, so React Router can show the page', async () => {
    const response = await request(createApp({ clientDir })).get('/manage');

    expect(response.status).toBe(200);
    expect(response.text).toContain('SlotKeeper test page');
  });

  it('still answers an unknown API address with the JSON 404', async () => {
    const response = await request(createApp({ clientDir })).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('does not serve pages when no folder is given', async () => {
    const response = await request(createApp()).get('/manage');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
