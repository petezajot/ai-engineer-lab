// Módulo 04 — Lección 3: Enrutamiento Inteligente de Modelos (Model Routing)
import 'dotenv/config';
import { generateText, Output } from 'ai';
import { google } from '@ai-sdk/google';
import { z } from 'zod';

// Definicion de niveles de computo (Tiers)
const fastModel  = google('gemini-3.5-flash-lite'); // Tier 1: Rápido y ultra-económico
const heavyModel = google('gemini-3.5-flash-lite') // Tier 2: Razonamiento pesado (en prod: Pro / Thinking)

// Esquema de clasificación estructurada (Structured Output = Salida Estructurada)
const RoutingDecisionSchema = z.object({
    complexity: z.enum(['simple', 'complex']).describe('Nivel de dificultad de la consulta'),
    reason:     z.string().describe('Justificación concisa de la decisión de enrutamiento'),
});

// 2. Clasificador de complejidad mediante Structured Output
async function classifyQuery(query: string) {
    const { output } = await generateText({
        model: fastModel,
        output: Output.object({ schema: RoutingDecisionSchema }),
        system: `Eres un clasificador de consultas para enrutamiento de modelos.
        Clasifica como:
        - 'simple': si es un saludo, pregunta frecuente, definición rápida o consulta directa sin lógica compleja.
        - 'complex': si involucra diseño de arquitectura, lógica multinivel, algoritmos, depuración de código o análisis profundo.`,
        prompt: `Consulta a evaluar: "${query}"`,
    });

    return output;
};

// 3. Gateway de enrutamiento dinámico y ejecución
async function handleUserQuery(query: string) {
    console.log(`\n======================================================`);
    console.log(`📥 [CONSULTA ENTRANTE]: "${query}"`);

    const start = Date.now();

    // 1. Clasificación rápida con el modelo ligero
    const decision    = await classifyQuery(query);
    const isComplex   = decision.complexity === 'complex';
    const targetModel = isComplex ? heavyModel : fastModel;
    const tierName    = isComplex ? 'Tier 2 (Heavy Model)' : 'Tier 1 (Fast Model)';

    console.log(`⏱️ [ENRUTADO A]: ${tierName}`);
    console.log(`💡 [MOTIVO]: ${decision.reason}`);

    // 2. Inferencia con el modelo seleccionado
    const response = await generateText({
        model: targetModel,
        system: isComplex
                ? 'Eres un arquitecto de software senior. Brinda análisis técnicos profundos, estructurados y de alto nivel.'
                : 'Eres un asistente de soporte ágil y conciso. Responde directamente en 1 o 2 oraciones.',
        prompt: query,
    });

    const durationMS = Date.now() - start;
    console.log(`⏱️ [TIEMPO TOTAL]: ${durationMS}ms | Tokens: ${response.usage.totalTokens}`);
    console.log(`🤖 [RESPUESTA]:\n${response.text.trim()}`);
};

// 4. Simulación multi-escenario para validar el enrutamiento inteligente
async function main() {
    console.log('=== EXPERIMENTO DE MODEL ROUTING & CASCADING ===');

    // Caso 1: Consulta básica de soporte / FAQ
    await handleUserQuery('Hola, ¿cuál es el horario de atención al cliente de la tienda online?');

    // Caso 2: Consulta de alta complejidad técnica y arquitectónica
    await handleUserQuery(`Necesito diseñar una arquitectura distribuida tolerante a fallos para procesar 
        100,000 transacciones por segundo con consistencia eventual en Kubernetes y multi-región. 
        ¿Qué componentes y patrones recomiendas?`
    );

    // Caso 3: Consulta técnica puntual y acotada
    await handleUserQuery('¿Cuál es la diferencia técnica entre cifrado simétrico y asimétrico en una sola oración?');
}   

main().catch(console.error);