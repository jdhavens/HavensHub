import { NextResponse } from 'next/server';
import React from 'react';
import { renderToBuffer } from '@react-pdf/renderer';
import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';

// POST generate PDF contract
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      customerName,
      customerEmail,
      customerArea,
      tierName,
      tierTagline,
      pricing,
      includes,
      effectiveDate,
      signatureDataUrl,
    } = body;

    // Validate required fields
    if (!customerName || !tierName || !signatureDataUrl) {
      return NextResponse.json(
        { error: 'Missing required fields: customerName, tierName, and signatureDataUrl are required' },
        { status: 400 }
      );
    }

    // Define PDF styles
    const styles = StyleSheet.create({
      page: {
        padding: 40,
        fontSize: 12,
        fontFamily: 'Helvetica',
      },
      header: {
        marginBottom: 30,
        borderBottom: '2 solid #ED2725',
        paddingBottom: 15,
      },
      title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#2f2f2f',
        marginBottom: 5,
      },
      subtitle: {
        fontSize: 14,
        color: '#666',
      },
      section: {
        marginBottom: 20,
      },
      sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#2f2f2f',
        marginBottom: 10,
        borderBottom: '1 solid #e5e5e5',
        paddingBottom: 5,
      },
      row: {
        flexDirection: 'row',
        marginBottom: 8,
      },
      label: {
        width: '40%',
        fontWeight: 'bold',
        color: '#2f2f2f',
      },
      value: {
        width: '60%',
        color: '#333',
      },
      pricing: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#ED2725',
        marginTop: 10,
        marginBottom: 10,
      },
      includesList: {
        marginTop: 10,
      },
      includeItem: {
        flexDirection: 'row',
        marginBottom: 5,
        paddingLeft: 10,
      },
      checkmark: {
        marginRight: 8,
        color: '#ED2725',
      },
      signatureSection: {
        marginTop: 40,
        paddingTop: 20,
        borderTop: '2 solid #e5e5e5',
      },
      signatureBox: {
        marginTop: 20,
        padding: 10,
        border: '1 solid #e5e5e5',
        minHeight: 100,
      },
      signatureImage: {
        maxWidth: '100%',
        maxHeight: 100,
      },
      footer: {
        marginTop: 40,
        paddingTop: 20,
        borderTop: '1 solid #e5e5e5',
        fontSize: 10,
        color: '#666',
        textAlign: 'center',
      },
    });

    // Build includes list items
    const includeItems = (includes || []).map((item: string, index: number) =>
      React.createElement(
        View,
        { key: index, style: styles.includeItem },
        React.createElement(Text, { style: styles.checkmark }, '✓'),
        React.createElement(Text, {}, item)
      )
    );

    // Generate PDF using React.createElement (required for API routes)
    const ContractDocument = React.createElement(
      Document,
      {},
      React.createElement(
        Page,
        { size: 'A4', style: styles.page },
        // Header
        React.createElement(
          View,
          { style: styles.header },
          React.createElement(Text, { style: styles.title }, 'Service Club Membership Agreement'),
          React.createElement(Text, { style: styles.subtitle }, 'Havens Hub HVAC Services')
        ),
        // Customer Information
        React.createElement(
          View,
          { style: styles.section },
          React.createElement(Text, { style: styles.sectionTitle }, 'Customer Information'),
          React.createElement(
            View,
            { style: styles.row },
            React.createElement(Text, { style: styles.label }, 'Name:'),
            React.createElement(Text, { style: styles.value }, customerName)
          ),
          customerEmail
            ? React.createElement(
                View,
                { style: styles.row },
                React.createElement(Text, { style: styles.label }, 'Email:'),
                React.createElement(Text, { style: styles.value }, customerEmail)
              )
            : null,
          React.createElement(
            View,
            { style: styles.row },
            React.createElement(Text, { style: styles.label }, 'Service Area:'),
            React.createElement(Text, { style: styles.value }, customerArea || 'N/A')
          )
        ),
        // Membership Tier
        React.createElement(
          View,
          { style: styles.section },
          React.createElement(Text, { style: styles.sectionTitle }, 'Membership Tier'),
          React.createElement(
            Text,
            { style: { fontSize: 18, fontWeight: 'bold', color: '#2f2f2f', marginBottom: 5 } },
            tierName
          ),
          tierTagline
            ? React.createElement(
                Text,
                { style: { color: '#666', marginBottom: 15 } },
                tierTagline
              )
            : null,
          pricing
            ? React.createElement(Text, { style: styles.pricing }, pricing)
            : null,
          includes && includes.length > 0
            ? React.createElement(
                View,
                { style: styles.includesList },
                React.createElement(
                  Text,
                  { style: { fontWeight: 'bold', marginBottom: 8, color: '#2f2f2f' } },
                  'Includes:'
                ),
                ...includeItems
              )
            : null
        ),
        // Effective Date
        React.createElement(
          View,
          { style: styles.section },
          React.createElement(Text, { style: styles.sectionTitle }, 'Agreement Details'),
          React.createElement(
            View,
            { style: styles.row },
            React.createElement(Text, { style: styles.label }, 'Effective Date:'),
            React.createElement(Text, { style: styles.value }, effectiveDate || 'N/A')
          )
        ),
        // Signature Section
        React.createElement(
          View,
          { style: styles.signatureSection },
          React.createElement(Text, { style: styles.sectionTitle }, 'Customer Signature'),
          React.createElement(
            Text,
            { style: { marginBottom: 10, color: '#666' } },
            'By signing below, I agree to the terms and conditions of this Service Club Membership Agreement.'
          ),
          signatureDataUrl
            ? React.createElement(
                View,
                { style: styles.signatureBox },
                React.createElement(Image, { src: signatureDataUrl, style: styles.signatureImage })
              )
            : null,
          React.createElement(
            View,
            { style: { marginTop: 15 } },
            React.createElement(Text, { style: { marginBottom: 5 } }, `Signed: ${customerName}`),
            React.createElement(
              Text,
              { style: { fontSize: 10, color: '#666' } },
              `Date: ${effectiveDate || 'N/A'}`
            )
          )
        ),
        // Footer
        React.createElement(
          View,
          { style: styles.footer },
          React.createElement(
            Text,
            {},
            'This is a legally binding agreement. Please retain a copy for your records.'
          ),
          React.createElement(
            Text,
            { style: { marginTop: 5 } },
            'Havens Hub HVAC Services - All rights reserved'
          )
        )
      )
    );

    const pdfBuffer = await renderToBuffer(ContractDocument);

    // Return PDF as response
    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="service-club-contract-${customerName.replace(/\s+/g, '-')}-${Date.now()}.pdf"`,
      },
    });
  } catch (error) {
    console.error('Error generating PDF:', error);
    return NextResponse.json(
      {
        error: 'Failed to generate PDF',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
