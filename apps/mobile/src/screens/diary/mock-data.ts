export interface DiaryPost {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  image: string;
  publishedAt: string;
  author: string;
  readMinutes: number;
  body: string[];
}

export const DIARY_POSTS: DiaryPost[] = [
  {
    id: "musify-0-1-0",
    title: "Musify 0.1.0 ya está aquí",
    subtitle:
      "Una base nueva, más rápida y preparada para crecer contigo.",
    category: "Novedades",
    image: "https://picsum.photos/seed/musify-01/1200/800",
    publishedAt: "2026-11-28",
    author: "Equipo Musify",
    readMinutes: 4,
    body: [
      "Después de meses de trabajo silencioso, Musify 0.1.0 ve la luz. Esta primera versión pública llega con un motor de reproducción reconstruido, una navegación más fluida y un sistema de descargas que por fin se siente parte natural de la app.",
      "También estrenamos el Diario de Musify, el espacio donde compartiremos novedades, decisiones de diseño y pequeñas historias detrás de cada actualización. Queremos que conozcas no solo lo que cambia, sino también por qué cambia.",
      "Gracias a quienes probaron las versiones internas y reportaron cada detalle. Este es solo el comienzo: el roadmap está abierto y tu feedback lo mueve.",
    ],
  },
  {
    id: "descargas-offline",
    title: "Descargas sin conexión: la guía completa",
    subtitle:
      "Todo lo que necesitas saber para llevar tu música a todas partes, incluso sin señal.",
    category: "Tips",
    image: "https://picsum.photos/seed/musify-02/1200/800",
    publishedAt: "2026-11-20",
    author: "Equipo Musify",
    readMinutes: 5,
    body: [
      "El modo offline de Musify guarda tus canciones, álbumes y playlists en el dispositivo para que puedas escucharlas sin gastar datos. Solo tienes que abrir el menú de cualquier contenido y elegir la opción de descarga.",
      "Puedes seguir el progreso desde la sección Descargas, pausar, reanudar o cancelar cada elemento. Las descargas pendientes se retoman automáticamente cuando vuelve la conexión, así que no pierdes nada si te quedas sin señal a mitad de camino.",
      "Consejo: descarga tus playlists favoritas antes de un viaje y activa el modo avión para comprobar que todo suena exactamente igual que en streaming.",
    ],
  },
  {
    id: "portadas-del-mes",
    title: "Cómo elegimos las portadas del mes",
    subtitle:
      "Un vistazo al proceso creativo detrás de las imágenes que abren cada mes.",
    category: "Comunidad",
    image: "https://picsum.photos/seed/musify-03/1200/800",
    publishedAt: "2026-11-12",
    author: "Mariana Ruiz",
    readMinutes: 4,
    body: [
      "Cada mes revisamos cientos de propuestas visuales para elegir las portadas que acompañan nuestras playlists editoriales. No buscamos solo una imagen bonita: queremos que cuente algo sobre el estado de ánimo de la selección.",
      "El proceso empieza con una lluvia de ideas del equipo de diseño, sigue con pruebas de color sobre el reproductor y termina con una votación abierta en la comunidad. Las favoritas del público siempre tienen un lugar asegurado.",
      "Si quieres participar, publica tu propuesta con la etiqueta #PortadasMusify. Cada mes elegimos tres ideas de la comunidad y las llevamos a la app.",
    ],
  },
  {
    id: "reproductor-60fps",
    title: "Detrás del reproductor: 60 fps en cada desplazamiento",
    subtitle:
      "Las decisiones técnicas que hacen que moverse por Musify se sienta ligero.",
    category: "Actualizaciones",
    image: "https://picsum.photos/seed/musify-04/1200/800",
    publishedAt: "2026-11-05",
    author: "KarlinCoder",
    readMinutes: 6,
    body: [
      "Una de las metas de esta versión era simple de decir y difícil de lograr: que cada gesto se sintiera inmediato. Para conseguirlo movimos las animaciones al hilo nativo y redujimos el trabajo del hilo de JavaScript al mínimo.",
      "Las listas largas ahora reciclan sus componentes de forma más agresiva, y las portadas se cargan de forma progresiva: primero una versión borrosa, luego la imagen final. El resultado es menos saltos y desplazamientos más estables.",
      "Seguimos midiendo el rendimiento en dispositivos de gama baja. Si notas algún tirón en tu teléfono, cuéntanoslo desde Soporte: los reportes con modelo y versión de Android son oro para nosotros.",
    ],
  },
  {
    id: "playlist-noches-neon",
    title: "Playlist del mes: Noches de neón",
    subtitle:
      "Sintetizadores, luces de ciudad y una hora de música para conducir de madrugada.",
    category: "Playlists",
    image: "https://picsum.photos/seed/musify-05/1200/800",
    publishedAt: "2026-10-29",
    author: "Equipo Musify",
    readMinutes: 3,
    body: [
      "Noches de neón nació de una lista de reproducción personal que creció hasta convertirse en un viaje completo. Synthwave, dream pop y electrónica suave para esas horas en las que la ciudad parece otra.",
      "La curamos pensando en trayectos largos: arranca con calma, sube la energía a mitad de camino y aterriza con temas más íntimos. Ideal para escuchar con auriculares y la ventanilla abajo.",
      "Ya está disponible en la sección de playlists destacadas. Añádela a tu biblioteca y cuéntanos qué tema te atrapó primero.",
    ],
  },
  {
    id: "entrevista-karlincoder",
    title: "Entrevista: KarlinCoder habla del futuro de Musify",
    subtitle:
      "El creador de la app responde sobre diseño, descargas y lo que viene.",
    category: "Entrevistas",
    image: "https://picsum.photos/seed/musify-06/1200/800",
    publishedAt: "2026-10-21",
    author: "Redacción Musify",
    readMinutes: 7,
    body: [
      "KarlinCoder empezó Musify como un experimento para escuchar su biblioteca sin depender de una conexión estable. Hoy el proyecto tiene una comunidad que crece cada semana y un roadmap que no deja de moverse.",
      "«Lo más difícil no fue reproducir audio, fue hacer que todo se sintiera coherente», cuenta. «Una app de música tiene que responder al instante; si un gesto tarda medio segundo, ya se siente rota».",
      "Sobre el futuro, adelanta dos frentes: un ecualizador integrado y letras sincronizadas. «Quiero que Musify sea el reproductor que yo quería tener: rápido, honesto y sin ruido innecesario».",
    ],
  },
  {
    id: "trucos-busqueda",
    title: "5 trucos para dominar la búsqueda",
    subtitle:
      "Encuentra artistas, álbumes y canciones en segundos con estos atajos.",
    category: "Tips",
    image: "https://picsum.photos/seed/musify-07/1200/800",
    publishedAt: "2026-10-14",
    author: "Equipo Musify",
    readMinutes: 3,
    body: [
      "La búsqueda de Musify entiende nombres parciales: escribe solo una parte del título o del artista y los resultados aparecerán igual. Cuanto más específico seas, mejor será el orden de los resultados.",
      "Puedes filtrar por tipo de contenido desde los chips superiores: canciones, álbumes, artistas o playlists. Combinar el filtro con una búsqueda corta suele ser la forma más rápida de llegar a lo que buscas.",
      "Y un último truco: mantén pulsado un resultado para ver opciones rápidas como reproducir, descargar o añadir a la cola, sin salir de la pantalla de búsqueda.",
    ],
  },
  {
    id: "nuevo-diario",
    title: "El nuevo Diario de Musify",
    subtitle:
      "Un espacio para contar lo que pasa detrás de la app.",
    category: "Novedades",
    image: "https://picsum.photos/seed/musify-08/1200/800",
    publishedAt: "2026-10-06",
    author: "Equipo Musify",
    readMinutes: 2,
    body: [
      "Hoy abrimos el Diario de Musify, un rincón dentro de la app para compartir novedades, guías y las historias que normalmente se quedan fuera de las notas de versión.",
      "Publicaremos cada semana: actualizaciones, entrevistas con el equipo, playlists editoriales y consejos para sacar más partido a tus descargas.",
      "Puedes llegar aquí desde el menú lateral, en la opción Diario de Musify. Si hay un tema que te gustaría leer, escríbenos desde Soporte.",
    ],
  },
  {
    id: "reportar-errores",
    title: "Cómo reportar un error de forma útil",
    subtitle:
      "Una guía rápida para que tu reporte llegue con todo el contexto necesario.",
    category: "Comunidad",
    image: "https://picsum.photos/seed/musify-09/1200/800",
    publishedAt: "2026-09-27",
    author: "Equipo Musify",
    readMinutes: 4,
    body: [
      "Un buen reporte nos ahorra horas de investigación. Lo más importante es describir qué esperabas que ocurriera y qué ocurrió en realidad, con el mayor detalle posible.",
      "Añade el modelo de tu teléfono, la versión de Android o iOS y la versión de Musify. Si el error ocurre en una pantalla concreta, indica también el contenido que estabas viendo.",
      "Puedes enviarnos el reporte desde Soporte en el menú lateral. Si es posible, adjunta una captura o un video corto: una imagen vale más que mil líneas de log.",
    ],
  },
  {
    id: "roadmap",
    title: "Roadmap: lo que viene para Musify",
    subtitle:
      "Ecualizador, letras sincronizadas y más control sobre tus descargas.",
    category: "Novedades",
    image: "https://picsum.photos/seed/musify-10/1200/800",
    publishedAt: "2026-09-15",
    author: "KarlinCoder",
    readMinutes: 5,
    body: [
      "El roadmap público de Musify ya está disponible y se actualizará cada mes. Las prioridades actuales son claras: mejorar el rendimiento en dispositivos de gama media y ampliar las opciones del reproductor.",
      "En las próximas versiones trabajaremos en un ecualizador con presets, letras sincronizadas y una gestión de descargas más granular, con control de calidad y espacio utilizado por álbum.",
      "También queremos mejorar la accesibilidad: lectores de pantalla más completos y controles con tamaños táctiles adaptados. Si tienes una petición que no aparece en la lista, escríbenos desde Soporte.",
    ],
  },
];
