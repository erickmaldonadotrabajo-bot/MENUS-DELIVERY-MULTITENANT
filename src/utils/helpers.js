export const limpiarTexto = (texto, maxLength = 200) => {
    if (!texto) return "";
    return String(texto)
        .replace(/[<>]/g, '') 
        .substring(0, maxLength)
        .trim();
};

// Se usa formula de haversine con tortuosidad para calcular distancia estimada.
export const calculateDistance = (lat1, lon1, lat2, lon2) => { 
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180; 
    const dLon = (lon2 - lon1) * Math.PI / 180; 
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + 
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
              Math.sin(dLon / 2) * Math.sin(dLon / 2); 
              
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); 
    
    const distanciaRectaKm = R * c;

    const FACTOR_DESVIO = 1.35; 

    return Number((distanciaRectaKm * FACTOR_DESVIO).toFixed(2)); 
};

export const getCleanDomain = () => {
    let hostname = window.location.hostname;
    hostname = hostname.replace(/^www\./, '');
    hostname = hostname.split(':')[0];
    return hostname.trim().toLowerCase();
};

export const isPremiumDomain = () => {
    const cleanHostname = getCleanDomain();
    return (
        cleanHostname !== 'localhost' &&
        cleanHostname !== '127.0.0.1' &&
        !cleanHostname.endsWith('vercel.app')
    
    );
};

export const verificarHorarioAutomático = (horariosDB) => {
    // Si no hay horarios configurados por alguna razón, por seguridad lo marcamos abierto
    if (!horariosDB) return true; 

    const ahora = new Date();
    // Arreglo para traducir el día de Date() (0-6) a nuestras llaves del JSON
    const diasSemana = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
    const diaActual = diasSemana[ahora.getDay()];
    
    const configHoy = horariosDB[diaActual];

    // Si el dueño puso que hoy no se abre (ej. miércoles cerrado), bloqueamos de inmediato
    if (!configHoy || configHoy.abierto === false) return false;

    // Convertir la hora actual a minutos totales (ej. 14:30 = 14 * 60 + 30 = 870 minutos)
    const minutosActuales = ahora.getHours() * 60 + ahora.getMinutes();

    // Convertir las horas de apertura y cierre a minutos totales
    const [horaApertura, minApertura] = configHoy.apertura.split(':').map(Number);
    const [horaCierre, minCierre] = configHoy.cierre.split(':').map(Number);

    const minutosApertura = horaApertura * 60 + minApertura;
    const minutosCierre = horaCierre * 60 + minCierre;

    // Evaluamos si el tiempo actual está dentro del rango
    return (minutosActuales >= minutosApertura && minutosActuales <= minutosCierre);
}