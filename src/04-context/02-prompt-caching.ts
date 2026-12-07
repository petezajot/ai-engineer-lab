// Módulo 04 — Lección 2: Prompt Caching y Optimización de Costos
import 'dotenv/config';
import { generateText } from 'ai';
import { google } from '@ai-sdk/google';

const model = google('gemini-3.5-flash-lite');

// 1. Prefijo estático corporativo: este texto no cambia entre consultas
const ENTERPRISE_SYSTEM_MANUAL = `
MANUAL DE OPERACIONES Y ARQUITECTURA DE DATOS (NIVEL EMPRESARIAL):
1. POLÍTICAS DE ACCESO: Todo endpoint interno requiere autenticación mutual TLS (mTLS) y tokens JWT con expiración máxima de 
15 mínutos.
2. BASE DE DATOS: Las replicas de lectura deben atender todas las consultas analíticas. Las transacciones de escritura se limitan
estrictamente al cluster primario.
3. CIFRADO: Toda la información en transito debe usar TLS 1.3 con suites de cifrado aprobadas por FIPS 140-3. Los datos 
en reposo deben cifrarse con AES-256-GCM.
4. TIEMPOS DE RESPUESTA (SLA): El P99 de latencia de API debe mantenerse por debajo de 120ms. si supera los 200ms durante 3 
minútos consecutivos, se dispara la alerta P1.
5. PROTOCOLO DE DESPLIEGUE: Despliegues tipo Canary con 5% de tráfico inicial durante 10 minútos antes de escalar al 100%. en caso
de error > 0.5%, rollback automático
`.trim();

// 2. Función de telemetría para auditar aciertos de caché (Cache Hits) y latencia
function logCacheTelemetry(
    label: string, 
    usage: any, 
    durationMS: number
) {
    const cached     = usage.inputTokenDetails?.cacheReadTokens ?? 0; // En Caliente
    const totalInput = usage.inputTokens ?? 0; // Total de tokens de entrada utilizados.
    const output     = usage.outputTokens ?? 0; // Total de tokebs de salida utilizados.

    console.log(`\n📊 [TELEMETRÍA - ${label}] (${durationMS}ms)`);
    console.log(`· Tokens de entrada totales: ${totalInput}`);
    console.log(`· Tokens leídos de caché:    ${cached}`);
    console.log(`· Tokens de salida:          ${output}`);

    if (cached > 0) {
        console.log(`✨ ¡CACHÉ HIT! Se ahorró el cómputo de ${cached} tokens en la GPU/TPU.`)
    } else {
        console.log(`❄ CACHÉ MISS (Tokens procesados en frío)`);
    }
}

// 3. Ejecutor de consultas con medición de tiempo y auditoría de caché.
async function askManual(
    question: string, 
    systemPrompt: string, 
    label: string
) {
    const start = Date.now();

    const response = await generateText({
        model,
        system: systemPrompt,
        prompt: question
    });

    const durationMS = Date.now() - start;
    logCacheTelemetry(
        label, 
        response.usage, 
        durationMS
    )

    console.log(`💬 Pregunta:  ${question}`);
    console.log(`🤖 Respuesta: ${response.text.trim()}\n`);
};

// 4. Comparativa práctica: Reutilización de prefijos vs Ruptura de caché
async function main() {
    console.log('=== EXPERIMENTO DE PROMPTS CACHING Y TOKEN ECONOMICS === \n');

    // Caso 1: Primera llamada (arranque en frío)
    await askManual(
        '¿Cual es la política de expiración de los tokens JWT?',
        ENTERPRISE_SYSTEM_MANUAL,
        'Llamada 1 (Cold Start - Primer uso del manual)'
    );

    // Caso 2: Segunda llamada con exactamente el mismo prefijo estático
    await askManual(
        '¿Qué algoritmo y estandar se exige para cifrar los datos en reposo?',
        ENTERPRISE_SYSTEM_MANUAL,
        'Llamada 2 (Warm Cache - Prefijo 100% idéntico)'
    );

    // Caso 3: El anti-patrón: Inyectar datos dinámicos al inicio del prefijo
    const brokenSystemManual = `[TIMESTAMP: ${new Date().toISOString()}]\n\n${ENTERPRISE_SYSTEM_MANUAL}`;
    await askManual(
        '¿Cuál es el SLA de latencia P99 de la API?',
        brokenSystemManual,
        'Llamada 3 (Caché Busting - Prefijo alterado con timestamp)'
    );
};

main().catch(console.error);