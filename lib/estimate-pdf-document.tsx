import React from 'react';
import { renderToBuffer } from '@react-pdf/renderer';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import { estimateLineExtended, estimateTotal, type CrmEstimateLine } from '@/lib/crm-estimate-types';

export type EstimatePdfPayload = {
  estimate: {
    title: string;
    notes: string | null;
    status: string;
    created_at: string;
  };
  lines: CrmEstimateLine[];
  customer: { full_name: string };
  location: {
    street: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
  };
  /** Visit this estimate is tied to */
  appointment: {
    title: string;
    starts_at: string;
    ends_at: string | null;
    service_club_member: boolean;
    membership_tier_snapshot: string | null;
  };
};

function formatMoney(n: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 11,
    fontFamily: 'Helvetica',
  },
  header: {
    marginBottom: 24,
    borderBottom: '2 solid #ED2725',
    paddingBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#2f2f2f',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#666',
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#2f2f2f',
    marginBottom: 8,
    borderBottom: '1 solid #e5e5e5',
    paddingBottom: 4,
  },
  row: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  label: {
    width: '32%',
    fontWeight: 'bold',
    color: '#2f2f2f',
  },
  value: {
    width: '68%',
    color: '#333',
  },
  tableHeader: {
    flexDirection: 'row',
    borderBottom: '1 solid #ccc',
    paddingBottom: 6,
    marginBottom: 6,
    fontWeight: 'bold',
    fontSize: 10,
  },
  tableRow: {
    flexDirection: 'row',
    marginBottom: 5,
    fontSize: 9,
  },
  colDesc: { width: '38%' },
  colQty: { width: '12%', textAlign: 'right' },
  colUnit: { width: '22%', textAlign: 'right' },
  colLine: { width: '28%', textAlign: 'right' },
  totalRow: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 10,
    borderTop: '2 solid #ED2725',
    justifyContent: 'flex-end',
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    marginRight: 12,
    color: '#2f2f2f',
  },
  totalValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#ED2725',
  },
  emptyNote: {
    fontSize: 10,
    color: '#888',
    fontStyle: 'italic',
  },
  footer: {
    marginTop: 32,
    paddingTop: 16,
    borderTop: '1 solid #e5e5e5',
    fontSize: 9,
    color: '#666',
    textAlign: 'center',
  },
});

function EstimatePdfDocument({ payload }: { payload: EstimatePdfPayload }) {
  const { estimate, lines, customer, location, appointment } = payload;
  const addrParts = [location.street, [location.city, location.state, location.zip].filter(Boolean).join(', ')].filter(
    Boolean
  );
  const addressLine = addrParts.join(' · ') || '—';
  const total = estimateTotal(lines);

  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>Service estimate</Text>
          <Text style={styles.subtitle}>{estimate.title}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Appointment</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Visit</Text>
            <Text style={styles.value}>{appointment.title}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Scheduled</Text>
            <Text style={styles.value}>
              {formatDateTime(appointment.starts_at)}
              {appointment.ends_at ? ` – ${formatDateTime(appointment.ends_at)}` : ''}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Service Club</Text>
            <Text style={styles.value}>
              {appointment.service_club_member
                ? `Yes${appointment.membership_tier_snapshot ? ` (${appointment.membership_tier_snapshot})` : ''}`
                : 'No'}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Customer &amp; location</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Customer</Text>
            <Text style={styles.value}>{customer.full_name}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Service address</Text>
            <Text style={styles.value}>{addressLine}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Estimate date</Text>
            <Text style={styles.value}>{formatDate(estimate.created_at)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Status</Text>
            <Text style={styles.value}>{estimate.status}</Text>
          </View>
        </View>

        {estimate.notes ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <Text style={{ color: '#333', lineHeight: 1.4 }}>{estimate.notes}</Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Line items</Text>
          {lines.length === 0 ? (
            <Text style={styles.emptyNote}>No line items on this estimate yet.</Text>
          ) : (
            <>
              <View style={styles.tableHeader}>
                <Text style={styles.colDesc}>Description</Text>
                <Text style={styles.colQty}>Qty</Text>
                <Text style={styles.colUnit}>Unit</Text>
                <Text style={styles.colLine}>Line total</Text>
              </View>
              {lines.map((line) => {
                const desc = `${line.brand} ${line.model_number} (${line.price_list_name})`;
                const lineTotal = estimateLineExtended(line);
                return (
                  <View key={line.id} style={styles.tableRow} wrap={false}>
                    <Text style={styles.colDesc}>{desc}</Text>
                    <Text style={styles.colQty}>{String(line.quantity)}</Text>
                    <Text style={styles.colUnit}>{formatMoney(Number(line.unit_cost))}</Text>
                    <Text style={styles.colLine}>{formatMoney(lineTotal)}</Text>
                  </View>
                );
              })}
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Estimate total</Text>
                <Text style={styles.totalValue}>{formatMoney(total)}</Text>
              </View>
            </>
          )}
        </View>

        <View style={styles.footer}>
          <Text>This estimate is provided for planning purposes. Please contact Havens Hub for questions or to proceed.</Text>
          <Text style={{ marginTop: 6 }}>Havens Hub HVAC Services</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function renderEstimatePdfBuffer(payload: EstimatePdfPayload): Promise<Buffer> {
  const doc = <EstimatePdfDocument payload={payload} />;
  return renderToBuffer(doc);
}
