import { limpiarTexto } from '../../utils/helpers';

const parseOrderItems = (raw) => {
    if (Array.isArray(raw)) return raw;
    if (typeof raw === 'string') {
        try {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    return [];
};

export const Ticket = ({ order, tienda }) => {
    if (!order || !tienda) return null;

    const date = order.created_at ? new Date(order.created_at).toLocaleString('es-MX') : '';
    const isDelivery = order.tipo_entrega === 'delivery';
    const items = parseOrderItems(order.detalle_json);

    const respuestasObj =
        order.respuestas_checkout &&
        typeof order.respuestas_checkout === 'object' &&
        !Array.isArray(order.respuestas_checkout)
            ? order.respuestas_checkout
            : {};

    const safeSubtotal = parseFloat(order.total_subtotal) || 0;
    const safeEnvio = parseFloat(order.total_envio) || 0;
    const safePropina = parseFloat(order.total_propina) || 0;
    const safeTotal = parseFloat(order.total_final) || 0;
    const safePagoCon = parseFloat(order.pago_con) || 0;
    const safeCambio = Math.max(0, safePagoCon - safeTotal);

    return (
        <div
            id="ticket-area"
            style={{
                position: 'fixed',
                top: 0,
                left: '-9999px',
                width: '58mm',
                maxWidth: '58mm',
                padding: '0 2mm',
                boxSizing: 'border-box',
                overflowWrap: 'break-word',
                wordBreak: 'break-word',
                backgroundColor: 'white',
                color: 'black',
                zIndex: -1
            }}
        >
            <div
                className="ticket-header"
                style={{
                    textAlign: 'center',
                    marginBottom: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center'
                }}
            >
                {tienda.logo_url && (
                    <img
                        src={tienda.logo_url}
                        alt="Logo"
                        style={{
                            width: '90px',
                            height: '90px',
                            borderRadius: '50%',
                            marginBottom: '5px',
                            filter: 'grayscale(100%)',
                            objectFit: 'cover'
                        }}
                    />
                )}
                <h2 style={{ fontSize: '20px', fontWeight: 'bold', margin: 0 }}>{tienda.nombre}</h2>
                <p style={{ fontWeight: 'bold', fontSize: '16px', margin: '4px 0' }}>
                    {isDelivery ? 'DOMICILIO' : 'PICKUP'}
                </p>
                <p style={{ fontSize: '12px', margin: 0 }}>{date}</p>
                <p style={{ fontSize: '12px', fontWeight: 'bold', margin: 0 }}>FOLIO: #{order.id}</p>
            </div>

            <div style={{ borderBottom: '2px dashed #000', margin: '5px 0', width: '100%' }}></div>

            <div style={{ fontSize: '14px', lineHeight: '1.25' }}>
                <p style={{ margin: 0 }}>
                    <strong>CTE:</strong> {limpiarTexto(order.cliente_nombre, 50)}
                </p>
                <p style={{ margin: 0 }}>
                    <strong>TEL:</strong> {order.cliente_telefono || 'N/D'}
                </p>
                {Object.keys(respuestasObj).map((k) => (
                    <p key={k} style={{ fontWeight: 'bold', margin: '3px 0 0 0' }}>
                        {limpiarTexto(k, 50).toUpperCase()}: {limpiarTexto(respuestasObj[k], 120).toUpperCase()}
                    </p>
                ))}
            </div>

            <div style={{ borderBottom: '2px dashed #000', margin: '5px 0', width: '100%' }}></div>

            {order.nota_cliente && (
                <div
                    style={{
                        border: '2px solid #000',
                        padding: '4px',
                        margin: '5px 0',
                        fontWeight: 'bold',
                        fontSize: '16px',
                        lineHeight: '1.25'
                    }}
                >
                    <p style={{ margin: 0 }}>NOTAS:</p>
                    <p style={{ fontSize: '16px', margin: 0 }}>{limpiarTexto(order.nota_cliente, 200)}</p>
                </div>
            )}

            <div style={{ width: '100%', fontSize: '18px', lineHeight: '1.25' }}>
                {items.map((item, i) => {
                    const itemPrice = parseFloat(item?.price) || 0;
                    const itemQty = parseInt(item?.qty, 10) || 1;
                    return (
                        <div
                            key={i}
                            style={{
                                marginBottom: '6px',
                                display: 'flex',
                                alignItems: 'flex-start',
                                justifyContent: 'space-between',
                                gap: '4px',
                                width: '100%'
                            }}
                        >
                            <div
                                style={{
                                    flex: '1 1 auto',
                                    minWidth: 0,
                                    overflowWrap: 'anywhere',
                                    wordBreak: 'break-word'
                                }}
                            >
                                <div style={{ fontWeight: 'bold' }}>
                                    -{itemQty} {limpiarTexto(item?.nombre, 120)}
                                </div>
                                {item?.isExtra && item?.extraAppliedName && (
                                    <div style={{ fontSize: '18px', fontWeight: 'bold', paddingLeft: '6px' }}>
                                        + {limpiarTexto(item.extraAppliedName, 1500)}
                                    </div>
                                )}
                                {item?.details && (
                                    <div style={{ fontSize: '16px', fontStyle: 'italic', fontWeight: 'bold', paddingLeft: '6px' }}>
                                        {limpiarTexto(item.details, 1500)}
                                    </div>
                                )}
                            </div>
                            <div
                                style={{
                                    flexShrink: 0,
                                    whiteSpace: 'nowrap',
                                    textAlign: 'right',
                                    fontWeight: 'bold',
                                    fontSize: '14px'
                                }}
                            >
                                ${(itemPrice * itemQty).toFixed(2)}
                            </div>
                        </div>
                    );
                })}
            </div>

            <div style={{ borderBottom: '2px dashed #000', margin: '5px 0', width: '100%' }}></div>

            <div
                style={{
                    textAlign: 'right',
                    marginTop: '5px',
                    borderTop: '1px solid #000',
                    paddingTop: '5px',
                    fontSize: '14px'
                }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>SUBTOTAL:</span>
                    <span>${safeSubtotal.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>ENVIO:</span>
                    <span>{isDelivery ? `$${safeEnvio.toFixed(2)}` : 'N/A'}</span>
                </div>
                {safePropina > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>PROPINA:</span>
                        <span>${safePropina.toFixed(2)}</span>
                    </div>
                )}
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontWeight: 'bold',
                        fontSize: '15px',
                        borderTop: '2px solid #000',
                        marginTop: '2px',
                        paddingTop: '2px'
                    }}
                >
                    <span>TOTAL:</span>
                    <span>${safeTotal.toFixed(2)}</span>
                </div>
            </div>

            <div style={{ textAlign: 'center', marginTop: '8px', fontSize: '13px' }}>
                <p style={{ margin: 0 }}>PAGO: {limpiarTexto(order.metodo_pago, 30)}</p>
                {String(order.metodo_pago || '').toLowerCase().includes('efectivo') && safePagoCon > 0 && (
                    <div style={{ margin: '4px 0' }}>
                        <p style={{ margin: 0 }}>PAGA CON: ${safePagoCon.toFixed(2)}</p>
                        <p style={{ fontWeight: 'bold', margin: 0 }}>CAMBIO: ${safeCambio.toFixed(2)}</p>
                    </div>
                )}
            </div>

            <div style={{ textAlign: 'center', marginTop: '12px', fontSize: '14px', paddingBottom: '10px' }}>
                <p style={{ margin: 0 }}>GRACIAS POR SU PREFERENCIA!</p>
            </div>
        </div>
    );
};