import { Column, ListItem } from '@umami/react-zen';
import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ComboBox } from '@/components/common/ComboBox';
import { LoadingPanel } from '@/components/common/LoadingPanel';
import { Panel } from '@/components/common/Panel';
import {
  useMessages,
  usePropertyFieldsQuery,
  useSessionDataPropertiesQuery,
} from '@/components/hooks';
import { PropertyChart } from '@/components/property-data/PropertyChart';
import { PropertyDateChart } from '@/components/property-data/PropertyDateChart';
import { PropertyFilterBar } from '@/components/property-data/PropertyFilterBar';
import { PropertyFilterButton } from '@/components/property-data/PropertyFilterButton';
import { PropertyNumericChart } from '@/components/property-data/PropertyNumericChart';
import { DATA_TYPE } from '@/lib/constants';
import type { PropertyFilter } from '@/lib/types';
import { SessionDataPivotTable } from '../session-data/SessionDataPivotTable';
import { SessionPropertyChart } from '../session-data/SessionPropertyChart';

export function SessionProperties({
  websiteId,
  controlsTarget,
}: {
  websiteId: string;
  controlsTarget?: HTMLElement | null;
}) {
  const [propertyName, setPropertyName] = useState('');
  const [propertyFilters, setPropertyFilters] = useState<PropertyFilter[]>([]);
  const { t, labels } = useMessages();
  const { data, isLoading, isFetching, error } = usePropertyFieldsQuery('session', websiteId);
  const { data: scopedData } = useSessionDataPropertiesQuery(
    websiteId,
    propertyName ? { propertyName, propertyFilters } : undefined,
    { enabled: !!propertyName },
  );

  const properties = useMemo(() => {
    if (!data) return [];
    const seen = new Set<string>();

    return data.filter((field: { propertyName: string; dataType: number }) => {
      if (seen.has(field.propertyName)) return false;
      seen.add(field.propertyName);
      return true;
    });
  }, [data]);

  const selectedProperty = useMemo(
    () => properties.find((field: { propertyName: string }) => field.propertyName === propertyName),
    [properties, propertyName],
  );
  const scopedProperties = useMemo(() => {
    if (!scopedData) return [];
    const seen = new Set<string>();

    return scopedData.filter((field: { propertyName: string }) => {
      if (seen.has(field.propertyName)) return false;
      seen.add(field.propertyName);
      return true;
    });
  }, [scopedData]);
  const scopedPropertyKeys = useMemo(
    () => scopedProperties.map((field: { propertyName: string }) => field.propertyName),
    [scopedProperties],
  );

  return (
    <LoadingPanel
      isLoading={isLoading}
      isFetching={isFetching}
      data={data}
      error={error}
      minHeight="300px"
    >
      <Column gap="6" minWidth="0">
        {data &&
          controlsTarget &&
          createPortal(
            <>
              <ComboBox
                placeholder={t(labels.property)}
                inputProps={{ 'aria-label': t(labels.property) }}
                className="min-w-0 flex-1 sm:w-64 sm:flex-none"
                inputValue={propertyName}
                onInputValueChange={setPropertyName}
              >
                {properties.map((field: { propertyName: string }) => (
                  <ListItem key={field.propertyName} id={field.propertyName}>
                    {field.propertyName}
                  </ListItem>
                ))}
              </ComboBox>
              {propertyName && (
                <PropertyFilterButton
                  source="session"
                  websiteId={websiteId}
                  fields={scopedProperties}
                  filters={propertyFilters}
                  onApply={setPropertyFilters}
                />
              )}
            </>,
            controlsTarget,
          )}
        {propertyName && (
          <PropertyFilterBar filters={propertyFilters} onChange={setPropertyFilters} />
        )}
        {propertyName && selectedProperty?.dataType === DATA_TYPE.number && (
          <PropertyNumericChart
            source="session"
            websiteId={websiteId}
            propertyName={propertyName}
            propertyFilters={propertyFilters}
          />
        )}
        {propertyName && selectedProperty?.dataType === DATA_TYPE.date && (
          <PropertyDateChart
            source="session"
            websiteId={websiteId}
            propertyName={propertyName}
            propertyFilters={propertyFilters}
          />
        )}
        {propertyName && selectedProperty?.dataType === DATA_TYPE.string && (
          <SessionPropertyChart
            websiteId={websiteId}
            propertyName={propertyName}
            propertyFilters={propertyFilters}
          />
        )}
        {propertyName && selectedProperty?.dataType === DATA_TYPE.boolean && (
          <PropertyChart
            source="session"
            websiteId={websiteId}
            propertyName={propertyName}
            propertyFilters={propertyFilters}
          />
        )}
        {propertyName && selectedProperty?.dataType === DATA_TYPE.array && (
          <PropertyChart
            source="session"
            websiteId={websiteId}
            propertyName={propertyName}
            propertyFilters={propertyFilters}
            seriesType="array"
          />
        )}
        {propertyName && (
          <Panel minWidth="0" width="100%">
            <SessionDataPivotTable
              websiteId={websiteId}
              propertyName={propertyName}
              propertyKeys={scopedPropertyKeys}
              propertyFilters={propertyFilters}
            />
          </Panel>
        )}
      </Column>
    </LoadingPanel>
  );
}
