import {
  Button,
  Column,
  Form,
  FormField,
  FormSubmitButton,
  Grid,
  Icon,
  Label,
  ListItem,
  Loading,
  Row,
  Select,
  TextField,
} from '@umami/react-zen';
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString } from 'libphonenumber-js';
import { useState } from 'react';
import { MultiSelect, MultiSelectItem } from '@/components/common/MultiSelect';
import {
  useApi,
  useConfig,
  useLinkQuery,
  useLinkVariablesQuery,
  useMessages,
} from '@/components/hooks';
import { useUpdateQuery } from '@/components/hooks/queries/useUpdateQuery';
import { RefreshCw } from '@/components/icons';
import { getRandomChars } from '@/lib/generate';
import { isValidLinkDestinationUrl } from '@/lib/link-variables';
import {
  buildWhatsAppChatUrl,
  isValidWhatsAppUrl,
  isWhatsAppLink,
  parseWhatsAppVariableUrl,
} from '@/lib/whatsapp-link';
import styles from './LinkEditForm.module.css';

const generateId = () => getRandomChars(9);
const DEFAULT_DOMAIN = '__default__';

function PhoneVariableSelect(props: {
  value?: string;
  onChange?: (value: string | number | null) => void;
}) {
  const { data, isLoading, isError } = useLinkVariablesQuery();
  return (
    <Select
      {...props}
      triggerProps={{ 'aria-label': 'Variable de número' }}
      buttonProps={{ className: 'w-full justify-between' }}
      placeholder={
        isLoading
          ? 'Cargando variables…'
          : isError
            ? 'No se pudieron cargar las variables'
            : 'Seleccionar variable'
      }
    >
      {(data || []).map((variable: { id: string; name: string }) => (
        <ListItem key={variable.id} id={`\${${variable.name}}`}>
          {variable.name}
        </ListItem>
      ))}
    </Select>
  );
}
const regionNames = new Intl.DisplayNames(['es'], { type: 'region' });
const countries = getCountries()
  .map(code => ({
    code,
    name: regionNames.of(code) || code,
    prefix: getCountryCallingCode(code),
    flag: String.fromCodePoint(...Array.from(code, char => 127397 + char.charCodeAt(0))),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'es'));

export function LinkEditForm({
  linkId,
  teamId,
  onSave,
  onClose,
  whatsapp = false,
}: {
  linkId?: string;
  teamId?: string;
  onSave?: () => void;
  onClose?: () => void;
  whatsapp?: boolean;
}) {
  const { t, labels, messages, getErrorMessage } = useMessages();
  const { mutateAsync, error, isPending, touch, toast } = useUpdateQuery(
    linkId ? `/links/${linkId}` : '/links',
    {
      id: linkId,
      teamId,
    },
  );
  const config = useConfig();
  const { get, useQuery } = useApi();
  const { data: linkConfig } = useQuery({
    queryKey: ['link-domains-config'],
    queryFn: () => get('/config'),
    staleTime: 0,
  });
  const cloudMode = config?.cloudMode;
  const baseDomain = config?.baseDomain;
  const linkDomains: string[] = linkConfig?.linkDomains || [];
  const defaultDomain = baseDomain || globalThis?.location?.hostname || t(labels.defaultDomain);
  const defaultDomainLabel = `https://${defaultDomain}`;
  const hostUrl = baseDomain ? `${defaultDomainLabel}/q` : `${globalThis?.location?.origin}/q`;
  const defaultDomainUrls = [hostUrl, ...linkDomains.map(domain => `https://${domain}/q`)];
  const { data, isLoading } = useLinkQuery(linkId);
  const { data: variables } = useLinkVariablesQuery();
  const linkData = data && {
    ...data,
    domains: [
      ...(data.isDefaultDomainEnabled ? [DEFAULT_DOMAIN] : []),
      ...(data.domains?.map(({ domain }) => domain.hostname) || []),
    ],
  };
  const whatsappType = data?.type || (whatsapp ? 'whatsapp-chat' : 'link');
  const variableUrl =
    data && whatsappType === 'whatsapp-chat' ? parseWhatsAppVariableUrl(data.url) : null;
  const parsedUrl = data && isWhatsAppLink(whatsappType) && !variableUrl ? new URL(data.url) : null;
  const [defaultSlug] = useState(generateId());
  const [selectedPrefix, setSelectedPrefix] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [phoneMode, setPhoneMode] = useState<'normal' | 'variables' | null>(null);

  const handleSubmit = async ({ domains = [], phone, message, groupUrl, ...data }: any) => {
    const type = linkId ? whatsappType : data.type;
    const variable = variables?.find((v: { name: string }) => `\${${v.name}}` === phone);
    const url =
      type === 'whatsapp-chat'
        ? variableUrl && variableUrl.phone === phone && variableUrl.message === (message || '')
          ? linkData.url
          : buildWhatsAppChatUrl(phone, message || '', variable?.value)
        : type === 'whatsapp-group'
          ? groupUrl
          : data.url;
    if (!url) return;
    await mutateAsync(
      {
        ...data,
        url,
        domains: domains.filter((domain: string) => domain !== DEFAULT_DOMAIN),
        isDefaultDomainEnabled: domains.includes(DEFAULT_DOMAIN),
      },
      {
        onSuccess: async () => {
          toast(t(messages.saved));
          touch('links');
          touch(`link:${linkId}`);
          onSave?.();
          onClose?.();
        },
      },
    );
  };

  const checkUrl = (url: string, formValues: any) => {
    if (
      !isValidLinkDestinationUrl(url.trim(), cloudMode) ||
      url.trim() === `${hostUrl}/${formValues.slug}`
    ) {
      return t(labels.invalidUrl);
    }
    return true;
  };

  if (linkId && isLoading) {
    return <Loading placement="absolute" />;
  }

  return (
    <Form
      onSubmit={handleSubmit}
      error={getErrorMessage(error)}
      defaultValues={{
        slug: defaultSlug,
        domains: [DEFAULT_DOMAIN],
        type: whatsappType,
        ...linkData,
        phone: variableUrl?.phone || parsedUrl?.searchParams.get('phone') || '',
        message: variableUrl?.message ?? parsedUrl?.searchParams.get('text') ?? '',
        groupUrl: whatsappType === 'whatsapp-group' ? data?.url : '',
      }}
    >
      {({ setValue, watch }) => {
        const slug = watch('slug');
        const domains = watch('domains') || [];
        const isDefaultDomainEnabled = domains.includes(DEFAULT_DOMAIN);
        const customDomains = domains.filter((domain: string) => domain !== DEFAULT_DOMAIN);
        const type = linkId ? whatsappType : watch('type');
        const whatsappLink = isWhatsAppLink(type);
        const phone = String(watch('phone') || '');
        const variableMode = phoneMode
          ? phoneMode === 'variables'
          : /^\$\{[a-z][a-z0-9_]*\}$/i.test(phone);
        const digits = phone.replace(/^\+/, '');
        const parsedCountry = digits
          ? parsePhoneNumberFromString(`+${digits}`)?.country
          : undefined;
        const matchingCountries = countries.filter(country => digits.startsWith(country.prefix));
        const longestPrefix = Math.max(
          0,
          ...matchingCountries.map(country => country.prefix.length),
        );
        const prefixCountries = matchingCountries.filter(
          country => country.prefix.length === longestPrefix,
        );
        const detectedCountry =
          parsedCountry || (prefixCountries.length === 1 ? prefixCountries[0].code : undefined);
        const manualCountry = countries.find(country => country.code === selectedPrefix);
        const selectedCountry = countries.find(
          country =>
            country.code ===
            (manualCountry && digits.startsWith(manualCountry.prefix)
              ? selectedPrefix
              : detectedCountry),
        );
        const search = countrySearch
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .trim();
        const filteredCountries = countries.filter(country =>
          `${country.name
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()} ${country.prefix} ${country.code.toLowerCase()}`.includes(search),
        );

        const destinationFields = whatsappLink ? (
          <Column gap="3" style={{ minWidth: 0 }}>
            {type === 'whatsapp-chat' ? (
              <>
                <Column gap="2">
                  <Row
                    alignItems="center"
                    justifyContent="space-between"
                    gap="2"
                    className={styles.phoneLabelRow}
                  >
                    <Label htmlFor={variableMode ? undefined : 'whatsapp-phone'}>
                      Nro. de WhatsApp
                    </Label>
                    <Row role="group" aria-label="Modo del número" className={styles.modeSwitch}>
                      <Button
                        type="button"
                        variant="quiet"
                        aria-pressed={!variableMode}
                        className={!variableMode ? styles.modeActive : undefined}
                        onPress={() => {
                          if (variableMode) {
                            setPhoneMode('normal');
                            setValue('phone', '', { shouldDirty: true });
                          }
                        }}
                      >
                        Normal
                      </Button>
                      <Button
                        type="button"
                        variant="quiet"
                        aria-pressed={variableMode}
                        className={variableMode ? styles.modeActive : undefined}
                        onPress={() => {
                          if (!variableMode) {
                            setPhoneMode('variables');
                            setValue('phone', '', { shouldDirty: true });
                          }
                        }}
                      >
                        Variables
                      </Button>
                    </Row>
                  </Row>
                  {variableMode ? (
                    <FormField
                      name="phone"
                      className={styles.fixedError}
                      rules={{
                        required: t(labels.required),
                        validate: (value: string) => {
                          const variable = variables?.find(
                            (v: { name: string }) => `\${${v.name}}` === value,
                          );
                          return (
                            (!!variable &&
                              (/^\+?[1-9]\d{6,14}$/.test(variable.value) ||
                                isValidWhatsAppUrl(
                                  'whatsapp-chat',
                                  variable.value,
                                  false,
                                  true,
                                ))) ||
                            'Selecciona una variable con un número o URL de WhatsApp válido.'
                          );
                        },
                      }}
                    >
                      <PhoneVariableSelect />
                    </FormField>
                  ) : (
                    <Grid
                      columns="minmax(0, 80px) minmax(0, 1fr)"
                      alignItems="start"
                      style={{ gap: 0 }}
                    >
                      <Column>
                        <Select
                          value={selectedCountry?.code}
                          allowSearch
                          searchValue={countrySearch}
                          onSearch={setCountrySearch}
                          onOpenChange={open => {
                            if (!open) setCountrySearch('');
                          }}
                          maxHeight="280px"
                          renderValue={() => (selectedCountry ? selectedCountry.flag : 'País')}
                          onChange={value => {
                            const country = countries.find(item => item.code === value);
                            if (!country) return;
                            const current = String(watch('phone') || '').replace(/^\+/, '');
                            const previous =
                              selectedCountry?.prefix ||
                              (current
                                ? parsePhoneNumberFromString(`+${current}`)?.countryCallingCode
                                : undefined);
                            if (!linkId || !current || previous) {
                              const local =
                                previous && current.startsWith(previous)
                                  ? current.slice(previous.length)
                                  : current;
                              const phone =
                                !previous && local.startsWith(country.prefix)
                                  ? local
                                  : `${country.prefix}${local}`;
                              setValue('phone', phone, {
                                shouldDirty: true,
                                shouldValidate: false,
                              });
                            }
                            setSelectedPrefix(country.code);
                          }}
                          triggerProps={{ 'aria-label': 'Prefijo de país' }}
                          buttonProps={{ className: 'w-full justify-between' }}
                          placeholder="País"
                        >
                          {filteredCountries.map(country => (
                            <ListItem key={country.code} id={country.code}>
                              {country.flag} {country.name} +{country.prefix}
                            </ListItem>
                          ))}
                        </Select>
                      </Column>
                      <FormField
                        id="whatsapp-phone"
                        name="phone"
                        className={styles.fixedError}
                        rules={{
                          required: t(labels.required),
                          validate: (value: string) =>
                            /^\+?[1-9]\d{6,14}$/.test(value) || 'Número inválido.',
                        }}
                      >
                        <TextField
                          placeholder="51987654321"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="off"
                        />
                      </FormField>
                    </Grid>
                  )}
                </Column>
                <FormField label="Mensaje Personalizado" name="message">
                  <TextField
                    asTextArea
                    rows={4}
                    resize="none"
                    autoComplete="off"
                    style={{ height: 120, maxHeight: 120, lineHeight: '24px', overflowY: 'auto' }}
                  />
                </FormField>
              </>
            ) : (
              <FormField
                label="Invitación del grupo"
                name="groupUrl"
                className={styles.fixedError}
                rules={{
                  required: t(labels.required),
                  validate: (value: string) =>
                    isValidWhatsAppUrl('whatsapp-group', value) || t(labels.invalidUrl),
                }}
              >
                <TextField placeholder="https://chat.whatsapp.com/..." autoComplete="off" />
              </FormField>
            )}
          </Column>
        ) : (
          <FormField
            label={t(labels.destinationUrl)}
            name="url"
            rules={{ required: t(labels.required), validate: checkUrl }}
          >
            <TextField placeholder="https://example.com" autoComplete="off" />
          </FormField>
        );

        const domainFields = cloudMode ? (
          <FormField
            name="slug"
            rules={{ required: t(labels.required) }}
            style={{ display: 'none' }}
          >
            <input type="hidden" />
          </FormField>
        ) : (
          <Grid
            columns={whatsappLink ? 'minmax(0, 1fr)' : { base: '1fr', md: '1fr 1fr' }}
            alignItems={whatsappLink ? 'start' : 'end'}
            style={{ minWidth: 0 }}
            gap
          >
            <FormField label={t(labels.domain)} name="domains">
              <MultiSelect
                value={domains}
                onChange={values => setValue('domains', values, { shouldDirty: true })}
                placeholder={t(labels.select)}
                renderValue={values =>
                  values
                    .map(domain =>
                      domain === DEFAULT_DOMAIN ? defaultDomainLabel : `https://${domain}`,
                    )
                    .join(', ')
                }
              >
                <MultiSelectItem value={DEFAULT_DOMAIN}>{defaultDomainLabel}</MultiSelectItem>
                {linkDomains.map(domain => (
                  <MultiSelectItem
                    key={domain}
                    value={domain}
                  >{`https://${domain}`}</MultiSelectItem>
                ))}
              </MultiSelect>
            </FormField>
            <Column style={{ position: 'relative' }}>
              <FormField
                name="slug"
                label={t(labels.slug)}
                className={whatsappLink ? styles.fixedError : undefined}
                rules={{ required: t(labels.required) }}
              >
                <TextField autoComplete="off" style={{ paddingInlineEnd: '2.5rem' }} />
              </FormField>
              <Button
                variant="quiet"
                style={{
                  position: 'absolute',
                  insetInlineEnd: 0,
                  bottom: 0,
                }}
                onPress={() => setValue('slug', generateId(), { shouldDirty: true })}
              >
                <Icon>
                  <RefreshCw />
                </Icon>
              </Button>
            </Column>
          </Grid>
        );

        return (
          <>
            <Grid
              columns={
                whatsapp && !linkId
                  ? { base: 'minmax(0, 1fr)', md: 'minmax(0, 220px) minmax(0, 1fr)' }
                  : whatsappLink
                    ? '1fr'
                    : { base: '1fr', md: '1fr 1fr' }
              }
              gap
            >
              {whatsapp && !linkId && (
                <FormField label="Tipo de enlace" name="type">
                  <Select
                    triggerProps={{ 'aria-label': 'Tipo de enlace' }}
                    buttonProps={{ className: 'w-full justify-between' }}
                  >
                    <ListItem id="whatsapp-chat">Chat individual</ListItem>
                    <ListItem id="whatsapp-group">Grupo de WhatsApp</ListItem>
                  </Select>
                </FormField>
              )}
              <FormField
                label={t(labels.name)}
                name="name"
                className={whatsappLink ? styles.fixedError : undefined}
                rules={{ required: t(labels.required) }}
              >
                <TextField autoComplete="off" autoFocus />
              </FormField>

              {!whatsappLink && destinationFields}
            </Grid>
            {!whatsappLink && <p className="text-sm text-muted">{t(messages.linkVariableHelp)}</p>}
            {whatsappLink ? (
              <Grid
                columns={{ base: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 2fr)' }}
                gap
                className="border-t border-edge pt-4"
                style={{ alignItems: 'start' }}
              >
                {domainFields}
                <div className={styles.whatsappDestination}>{destinationFields}</div>
              </Grid>
            ) : (
              domainFields
            )}

            <Column gap="1">
              <Label>{t(labels.link)}</Label>
              {[
                ...(isDefaultDomainEnabled
                  ? isWhatsAppLink(type)
                    ? [hostUrl]
                    : defaultDomainUrls
                  : []),
                ...customDomains.map((domain: string) => `https://${domain}/q`),
              ]
                .filter((baseUrl, index, urls) => urls.indexOf(baseUrl) === index)
                .map(baseUrl => (
                  <Row key={baseUrl} alignItems="center" gap>
                    <TextField
                      value={`${baseUrl}/${slug}`}
                      autoComplete="off"
                      isReadOnly
                      allowCopy
                      style={{ width: '100%' }}
                    />
                  </Row>
                ))}
              {!isDefaultDomainEnabled && customDomains.length === 0 && (
                <p className="text-sm text-muted">{t(labels.linkDisabled)}</p>
              )}
            </Column>

            <Row justifyContent="flex-end" paddingTop="3" gap="3">
              {onClose && (
                <Button isDisabled={isPending} onPress={onClose}>
                  {t(labels.cancel)}
                </Button>
              )}
              <FormSubmitButton>{t(labels.save)}</FormSubmitButton>
            </Row>
          </>
        );
      }}
    </Form>
  );
}
