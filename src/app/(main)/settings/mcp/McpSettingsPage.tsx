'use client';

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Column,
  Icon,
  TextField,
} from '@umami/react-zen';
import { useEffect, useState } from 'react';
import { PageBody } from '@/components/common/PageBody';
import { PageHeader } from '@/components/common/PageHeader';
import { Panel } from '@/components/common/Panel';
import { useApi, useConfig } from '@/components/hooks';
import { AlertTriangle } from '@/components/icons';
import { useApp } from '@/store/app';

export function McpSettingsPage() {
  const { cloudMode, mcpEnabled } = useConfig();
  const userId = useApp(state => state.user?.id);
  const [endpoint, setEndpoint] = useState('');
  const { get, post, put, useQuery, useMutation } = useApi();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['mcp-key', userId],
    queryFn: async () => {
      const existing = await get('/me/mcp-key');
      return existing.key ? existing : post('/me/mcp-key');
    },
    enabled: !cloudMode && !!mcpEnabled && !!userId,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const {
    mutateAsync,
    isPending,
    isError: regenerationError,
  } = useMutation({
    mutationFn: () => put('/me/mcp-key'),
  });

  useEffect(() => {
    setEndpoint(`${window.location.origin}${(process.env.basePath || '').replace(/\/$/, '')}/mcp`);
  }, []);

  if (cloudMode || !mcpEnabled) return null;

  return (
    <PageBody>
      <Column gap="3">
        <PageHeader title="MCP" />
        <Panel
          title="Conexión MCP"
          description="Copia tu enlace para conectar un cliente MCP a Umami."
        >
          <div className="mt-4 flex min-w-0 flex-col gap-5">
            {isLoading ? (
              <p className="text-sm text-fg-muted" role="status">
                Preparando tu enlace MCP…
              </p>
            ) : isError ? (
              <div className="flex flex-wrap items-center gap-3">
                <p role="alert">
                  No se pudo obtener tu enlace MCP. Comprueba tu sesión e inténtalo de nuevo.
                </p>
                <Button onPress={() => refetch()}>Reintentar</Button>
              </div>
            ) : /^umami_[A-Za-z0-9]{32}$/.test(data?.key || '') && endpoint ? (
              <>
                <TextField
                  label="URL del servidor MCP"
                  value={`${endpoint}/${data.key}`}
                  isReadOnly
                  allowCopy
                />
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    isDisabled={isPending}
                    onPress={async () => {
                      if (
                        !window.confirm('La URL anterior dejará de funcionar. ¿Deseas regenerarla?')
                      )
                        return;
                      try {
                        await mutateAsync();
                        await refetch();
                      } catch {
                        // The error is shown below.
                      }
                    }}
                  >
                    {isPending ? 'Regenerando…' : 'Regenerar enlace'}
                  </Button>
                  <p className="text-sm text-fg-muted">El enlace anterior dejará de funcionar.</p>
                </div>
              </>
            ) : null}
            {regenerationError && <p role="alert">No se pudo regenerar el enlace MCP.</p>}
            <Alert>
              <Icon>
                <AlertTriangle />
              </Icon>
              <AlertTitle>Protege tu enlace</AlertTitle>
              <AlertDescription>
                Tu enlace contiene una clave secreta y puede aparecer en registros. No lo compartas
                públicamente; regénéralo si se expone.
              </AlertDescription>
            </Alert>
            <details className="border-t border-edge pt-4 text-sm text-fg-muted">
              <summary className="cursor-pointer font-medium text-fg">Detalles de conexión</summary>
              <p className="mt-2">
                El cliente debe ser compatible con Streamable HTTP. Las consultas respetan los
                permisos de tu cuenta.
              </p>
              <p className="mt-2">
                Si cambia tu rol, este enlace se invalida. Vuelve a esta página para obtener uno
                nuevo y actualízalo en tu cliente.
              </p>
              <p className="mt-2 break-all">
                También puedes usar {endpoint || '/mcp'} con una clave API y la cabecera
                Authorization Bearer.
              </p>
            </details>
          </div>
        </Panel>
      </Column>
    </PageBody>
  );
}
