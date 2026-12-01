# Contrato Panel Web ↔ App Móvil (FER Conecta)

El panel y la app **no se hablan directamente**: ambos leen y escriben sobre el mismo proyecto de
Firebase (`fer-backend-4d5ba`) usando **Cloud Firestore**, **Cloud Storage**, **Firebase Auth** y **Firebase Cloud Messaging**.

## 1. Colección `anuncios`

Modelo completo en [`src/types/index.ts`](../src/types/index.ts) (`interface Anuncio`).

| Campo | Tipo | Uso en la app |
|---|---|---|
| `titulo`, `resumen`, `descripcion` | string | Tarjeta y detalle |
| `tags` | string[] | Si `tags[0] == "evento"`, mostrar botón **"Agregar a calendario"** |
| `isFeatured` | bool | Carrusel "Destacados" del inicio |
| `fecha` | Timestamp | Fecha del comunicado |
| `fechaEvento`, `fechaFin` | Timestamp / null | Inicio y fin con hora (para eventos) |
| `lugar` | string / null | Sede del evento |
| `imagenPrincipal`, `imagenesSecundarias` | URL / URL[] | Portada y galería (alojadas en Cloud Storage o URL https) |
| `adjuntos` | `{ nombre, url, tipo, tamano, path }[]` | PDFs / imágenes descargables (convocatorias, formatos) |
| `likes` | int | Contador de likes |
| `guardados` | int | Contador de usuarios que guardaron el anuncio |
| `agendados` | int | Contador de usuarios que agendaron el evento en su calendario |
| `audiencias` | `('becarios'｜'aspirantes')[]` | Segmento destino |
| `estado` | `'borrador'｜'publicado'｜'archivado'` | La app **solo** muestra `publicado` |
| `prioridad` | `'normal'｜'urgente'` | Badge "Urgente" |
| `publicarEn` | Timestamp | Si es futuro → está **programado**, no mostrar todavía |

## 2. Query que debe usar la app

```text
anuncios
  where estado == "publicado"
  where audiencias array-contains <"becarios" | "aspirantes">
  where publicarEn <= ahora
  orderBy publicarEn desc
  limit 20
```

Índice incluido en [`firestore.indexes.json`](../firestore.indexes.json).

## 3. Interacciones desde la app (`likes`, `guardados`, `agendados`)

Las reglas en [`firestore.rules`](../firestore.rules) (`cambioDeContador`) permiten que cualquier usuario autenticado
(incluida sesión anónima de aspirantes) actualice **un solo contador a la vez** con `+1` o `-1`:

- Dar / quitar like → `updateDoc(ref, { likes: increment(1) })` o `increment(-1)`
- Guardar / quitar de guardados → `updateDoc(ref, { guardados: increment(1) })` o `increment(-1)`
- Agendar / quitar de calendario → `updateDoc(ref, { agendados: increment(1) })` o `increment(-1)`

*(Nota: si un anuncio antiguo no tenía `guardados` o `agendados`, `increment(1)` en Firestore lo inicializa en `1` automáticamente).*

## 4. Usuarios y Administradores (`users/{uid}`)

- La app móvil puede guardar preferencias del becario en `users/{uid}` (institución, categorías silenciadas, etc.).
- Por seguridad, **ningún cliente puede escribir el campo `isAdmin`**.
- Los administradores del panel tienen `isAdmin: true` asignado directamente en `users/{uid}` desde Firebase Console.

## 5. Notificaciones Push (FCM + Cloud Functions)

- La app móvil se suscribe con `FirebaseMessaging.getInstance().subscribeToTopic("becarios")` o `"aspirantes"`, y crea el canal Android `fer_anuncios`.
- Cuando el admin publica un anuncio (o envía una campaña desde **Notificaciones Push**), el panel escribe en `notificaciones/{id}`.
- Las Cloud Functions en [`functions/src/index.ts`](../functions/src/index.ts) (`enviarNotificacion` y `despacharProgramadas`) envían el push usando la condición `'becarios' in topics || 'aspirantes' in topics` con `data.anuncioId` para abrir el anuncio al tocar la alerta.
