import type { Metadata } from 'next';
import { McpSettingsPage } from './McpSettingsPage';

export default function Page() {
  return <McpSettingsPage />;
}

export const metadata: Metadata = { title: 'MCP' };
