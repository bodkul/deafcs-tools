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
