import type { Lang } from './i18n';

// "What's new" in the popup: the newest release's highlights, short, in every language. The full
// list lives in the changelog on csdeaf.com (CHANGELOG_URL). Add the new release on top.
export interface Release {
  version: string;
  title: Record<Lang, string>;
  items: Record<Lang, string[]>;
}

export const CHANGELOG_URL = 'https://csdeaf.com/changelog?product=deafcs-tools';

export const RELEASES: Release[] = [
  {
    version: '1.6.0',
    title: {
      en: 'Match header and menu badges',
      ru: 'Шапка матча и значки в меню',
      uk: 'Шапка матчу й значки в меню',
      es: 'Cabecera del partido e insignias del menú',
      pt: 'Cabeçalho da partida e selos no menu',
    },
    items: {
      en: [
        'New Interface section: how the site looks',
        'Bo1 map and the stats timer in the match header',
        'Queues in the Menu: players queued in each mode',
        'Streams on Watch: live Twitch streams in the menu',
        'Stats: a tile per map, fits the narrow cards',
        'Report breakages: tells us when a feature breaks; in Settings',
        'Sign in on csdeaf.com to get on the leaderboard',
      ],
      ru: [
        'Новый раздел «Интерфейс»: как выглядит сайт',
        'Карта Bo1 и таймер статистики в шапке матча',
        'Очереди в меню: сколько игроков в поиске в каждом режиме',
        'Стримы на Watch: сколько стримов на Twitch сейчас',
        'Статистика: плитка на каждую карту, влезает в узкие карточки',
        '«Сообщать о поломках»: какая функция сломалась; в настройках',
        'Войдите на csdeaf.com, чтобы попасть в рейтинг',
      ],
      uk: [
        'Новий розділ «Інтерфейс»: як виглядає сайт',
        'Карта Bo1 і таймер статистики в шапці матчу',
        'Черги в меню: скільки гравців у пошуку в кожному режимі',
        'Стріми на Watch: скільки стрімів на Twitch зараз',
        'Статистика: плитка на кожну карту, вміщується у вузькі картки',
        '«Повідомляти про поломки»: яка функція зламалася; у налаштуваннях',
        'Увійдіть на csdeaf.com, щоб потрапити до рейтингу',
      ],
      es: [
        'Nueva sección Interfaz: cómo se ve el sitio',
        'Mapa Bo1 y temporizador de stats en la cabecera',
        'Colas en el menú: jugadores en cola por modo',
        'Streams en Watch: streams de Twitch en vivo en el menú',
        'Estadísticas: una ficha por mapa, caben en tarjetas estrechas',
        'Informar de fallos: nos dice qué función falla; en Ajustes',
        'Inicia sesión en csdeaf.com para entrar en la clasificación',
      ],
      pt: [
        'Nova seção Interface: como o site aparece',
        'Mapa Bo1 e timer de stats no cabeçalho',
        'Filas no menu: jogadores na fila por modo',
        'Streams no Watch: streams da Twitch ao vivo no menu',
        'Estatísticas: um bloco por mapa, cabem em cartões estreitos',
        'Relatar falhas: avisa qual recurso quebrou; em Configurações',
        'Entre no csdeaf.com para aparecer no ranking',
      ],
    },
  },
  {
    version: '1.5.0',
    title: {
      en: 'Stats after the match, maps and roles',
      ru: 'Статистика после матча, карты и роли',
      uk: 'Статистика після матчу, карти й ролі',
      es: 'Estadísticas tras la partida, mapas y roles',
      pt: 'Estatísticas após a partida, mapas e funções',
    },
    items: {
      en: [
        'New popup and a power button for the whole extension',
        'Ukrainian, Spanish and Portuguese',
        'Player & Map Stats stay on the scoreboard after the match',
        'Hover a player for matches, ELO, maps and role scores',
        'Maps over the last 100 matches, roles over all matches',
      ],
      ru: [
        'Новый попап и кнопка питания для всего расширения',
        'Украинский, испанский и португальский',
        'Статистика остаётся в таблице после матча',
        'Наведите на игрока: матчи, ELO, карты и очки ролей',
        'Карты за последние 100 матчей, роли за все матчи',
      ],
      uk: [
        'Новий попап і кнопка живлення для всього розширення',
        'Українська, іспанська та португальська',
        'Статистика залишається в таблиці після матчу',
        'Наведіть на гравця: матчі, ELO, карти й очки ролей',
        'Карти за останні 100 матчів, ролі за всі матчі',
      ],
      es: [
        'Nuevo popup y un botón de encendido para toda la extensión',
        'Ucraniano, español y portugués',
        'Las estadísticas siguen en la tabla tras la partida',
        'Pasa el ratón por un jugador: partidas, ELO, mapas y roles',
        'Mapas de las últimas 100 partidas, roles de todas',
      ],
      pt: [
        'Novo popup e um botão de energia para toda a extensão',
        'Ucraniano, espanhol e português',
        'As estatísticas ficam na tabela após a partida',
        'Passe o mouse num jogador: partidas, ELO, mapas e funções',
        'Mapas das últimas 100 partidas, funções de todas',
      ],
    },
  },
];
