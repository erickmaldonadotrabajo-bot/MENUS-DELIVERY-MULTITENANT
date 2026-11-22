// src/hooks/useDeliveryZone.js
import { useState, useCallback } from 'react';
import { calculateDistance } from '../utils/helpers';

export const useDeliveryZone = (storeConfig, showNotification) => {
    const [location, setLocation] = useState({ 
        lat: null, lng: null, status: 'idle', shippingCost: 0, zoneName: '', distance: 0, allowed: false 
    });

    const requestLocation = useCallback(() => {
        if (!navigator.geolocation) {
            setLocation(prev => ({ ...prev, status: 'error' }));
            return;
        }

        if (!window.confirm(`📍 ACEPTAR para obtener tu ubicación para la entrega de tu pedido.`)) return;
        
        setLocation(prev => ({ ...prev, status: 'loading' }));
        
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const distKm = calculateDistance(storeConfig.latitud, storeConfig.longitud, pos.coords.latitude, pos.coords.longitude);
                
                if (distKm > storeConfig.max_delivery_radius) {
                    setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude, status: 'success', allowed: false, shippingCost: 0, zoneName: 'Fuera de rango', distance: distKm });
                    alert(`⚠️ FUERA DE COBERTURA\nEstás a ${distKm.toFixed(2)} km.\nLímite máximo: ${storeConfig.max_delivery_radius} km.`);
                    return;
                }
                
                const matchedTier = storeConfig.delivery_tiers?.find(tier => distKm <= tier.maxDistance);
                
                if (matchedTier) {
                    setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude, status: 'success', allowed: true, shippingCost: matchedTier.cost, zoneName: matchedTier.name, distance: distKm });
                    if (typeof showNotification === 'function') {
                        showNotification(`✅ Estás en ${matchedTier.name}. Tarifa: $${matchedTier.cost}`, 3000);
                    }
                } else {
                    setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude, status: 'success', allowed: false, shippingCost: 0, zoneName: 'Error de tarifa', distance: distKm });
                    alert(`⚠️ Algo salió mal al obtener la ubicación, por favor haz tu pedido PICKUP y envía tu ubicación actual por WhatsApp, el costo de envío se calculará aparte.`);
                }
            },
            (err) => { 
                console.warn(`Fallo de GPS [Código ${err.code}]:`, err.message);
                setLocation(prev => ({ ...prev, status: 'error' })); 
                if (typeof showNotification === 'function') {
                    showNotification(
                        "⚠️ No pudimos obtener tu ubicación.\n\n1.- Haz tu pedido para 'Pasar a Recoger'\n2.- Envíanos tu UBICACIÓN ACTUAL por WhatsApp\n\nEl costo de envío se calculará aparte, gracias.",
                        10000
                    ); 
                }
            },
            { enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 }
        );
    }, [storeConfig, showNotification]);

    return { location, requestLocation, setLocation };
};