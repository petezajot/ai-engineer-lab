// Retrieval-Augmented Generation (Generación Aumentada por Recuperación)
/*
RAG significa Retrieval-Augmented Generation (Generación Aumentada por Recuperación). 
Es una arquitectura en la que un modelo de lenguaje (LLM) busca información relevante en una base de conocimiento externa antes 
de redactar su respuesta, en lugar de depender únicamente de lo que aprendió durante su entrenamiento.
*/
import 'dotenv/config';
import { google } from '@ai-sdk/google';
import { embedMany } from 'ai'; // Función del AI SDK para generar embeddings de múltiples textos en lote

const embeddingModel = google.embeddingModel('gemini-embedding-2'); // Instancia del modelo de embeddings de Google a utilizar

// Arreglo de frases de ejemplo (mascotas, economía y redes) que se convertirán en vectores
const phrases = [
  'El perro de mi vecino ladra cada mañana cuando el cartero deja las cartas en el portal.',
  'Mi gato duerme ocho horas al día sobre el sofá del salón, junto a la ventana.',
  'El cachorro corre detrás de la pelota por el parque hasta que se queda sin energía.',
  'El banco central subió los tipos de interés medio punto para frenar la inflación.',
  'La hipoteca a tipo fijo sube este mes porque el euríbor cerró en máximos anuales.',
  'El protocolo TCP/IP usa un handshake de tres vías para abrir una conexión.',
];

// Genera los vectores (embeddings) para todas las frases y obtiene el consumo de tokens (usage)
const { embeddings, usage } = await embedMany({
    model: embeddingModel,
    values: phrases, // Lista de textos de entrada a vectorizar
    // Opciones específicas de Google: taskType indica el propósito y outputDimensionality fija el tamaño del vector
    providerOptions: {google: { taskType: 'RETRIEVAL_DOCUMENT', outputDimensionality: 768 }},
});

// Imprime el total de tokens usados (usage.tokens) y la cantidad de dimensiones del primer vector (embeddings[0].length)
console.log('tokens:', usage?.tokens ?? 'n/a', '| dimensiones por vector:', embeddings[0]?.length);

// Calcula la similitud del coseno entre dos vectores numéricos a y b (devuelve un valor entre -1 y 1)
function coseno(a: number[], b: number[]): number {
    let dot = 0, na = 0, nb = 0; // dot: producto punto; na y nb: suma de cuadrados de cada vector
    for (let i = 0; i < a.length; i++) {
        dot += a[i]! * b[i]!; // Acumula el producto de los componentes en la posición i
        na  += a[i]! * a[i]!; // Acumula el cuadrado del componente i de a
        nb  += b[i]! * b[i]!; // Acumula el cuadrado del componente i de b
    }

    // Divide el producto punto entre el producto de las normas (magnitudes) de a y b
    return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// Construye una matriz NxN con la similitud del coseno entre cada par de vectores
const matrix = embeddings.map((a) => embeddings.map((b) => coseno(a, b)))
console.log('\nMatriz de similitud (coseno):') // Encabezado de la matriz en consola
// Formatea cada fila redondeando a 3 decimales (v.toFixed(3)) y separando columnas con espacios
console.log(matrix.map((fila) => fila.map((v) => v.toFixed(3)).join('   ')).join('\n'));

console.log('Vectores generados:', embeddings.length); // Imprime cuántos vectores se generaron (longitud de embeddings)
console.log('usage raw:', JSON.stringify(usage)); // Imprime el objeto usage completo serializado en JSON