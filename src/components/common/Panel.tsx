import {
  Button,
  Column,
  type ColumnProps,
  Heading,
  Icon,
  Row,
  Text,
  Tooltip,
  TooltipTrigger,
} from '@umami/react-zen';
import { type ReactNode, useState } from 'react';
import { useMessages } from '@/components/hooks';
import { Maximize, X } from '@/components/icons';

export interface PanelProps extends ColumnProps {
  title?: string;
  description?: string;
  allowFullscreen?: boolean;
  toolbar?: ReactNode;
  fullscreen?: boolean;
  onFullscreenChange?: (fullscreen: boolean) => void;
  hideFullscreenButton?: boolean;
}

const fullscreenStyles = {
  position: 'fixed',
  width: '100vw',
  height: '100vh',
  top: 0,
  left: 0,
  border: 'none',
  zIndex: 9999,
} as any;

export function Panel({
  title,
  description,
  allowFullscreen,
  toolbar,
  fullscreen,
  onFullscreenChange,
  hideFullscreenButton,
  style,
  children,
  height,
  width,
  ...props
}: PanelProps) {
  const { t, labels } = useMessages();
  const [internalFullscreen, setIsFullscreen] = useState(false);
  const isFullscreen = fullscreen ?? internalFullscreen;

  const handleFullscreen = () => {
    if (onFullscreenChange) onFullscreenChange(!isFullscreen);
    else setIsFullscreen(!isFullscreen);
  };

  return (
    <Column
      paddingY="6"
      paddingX={{ base: '3', md: '6' }}
      border
      borderRadius
      backgroundColor="surface"
      position="relative"
      gap
      {...props}
      style={{ ...style, ...(isFullscreen ? fullscreenStyles : { height, width }) }}
    >
      {title && <Heading>{title}</Heading>}
      {description && <Text color="muted">{description}</Text>}
      {((allowFullscreen && (!hideFullscreenButton || isFullscreen)) || toolbar) && (
        <Row justifyContent="flex-end" alignItems="center" gap>
          {toolbar}
          {allowFullscreen &&
            (isFullscreen ? (
              <Button
                size="sm"
                variant="quiet"
                aria-label={t(labels.close)}
                onPress={handleFullscreen}
              >
                <Icon>
                  <X />
                </Icon>
              </Button>
            ) : (
              <TooltipTrigger delay={0}>
                <Button size="sm" variant="quiet" onPress={handleFullscreen}>
                  <Icon>
                    <Maximize />
                  </Icon>
                </Button>
                <Tooltip>{t(labels.maximize)}</Tooltip>
              </TooltipTrigger>
            ))}
        </Row>
      )}
      {children}
    </Column>
  );
}
