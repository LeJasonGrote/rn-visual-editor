/**
 * Static preview approximating isn-mobile-app HomeScreen (production layout).
 * Not wired to the IR tree — matches Theme.tsx / HomeScreen subcomponents visually.
 */

import type { CSSProperties } from 'react';

function IconMenu() {
  return (
    <svg width={28} height={28} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M3 6h18M3 12h18M3 18h18" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden style={{ flexShrink: 0 }}>
      <circle cx="11" cy="11" r="7" stroke="#252525" strokeWidth={2} />
      <path d="M20 20l-4.3-4.3" stroke="#252525" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

function IconChevronDown() {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden style={{ flexShrink: 0 }}>
      <path d="M6 9l6 6 6-6" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const DIR_PATH =
  'M21.71 11.29l-9-9a.996.996 0 0 0-1.41 0l-9 9a.996.996 0 0 0 0 1.41l9 9c.39.39 1.02.39 1.41 0l9-9c.39-.38.39-1.01 0-1.41zM14 14.5V12h-4v3H8v-4c0-1.1.9-2 2-2h4V8.5l3.25 3.15L14 14.5z';

/** Material “directions” (turn / route), ~22px to match LargeInspectionCard. */
function IconDirections() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
      <path fill="#0F75BC" d={DIR_PATH} />
    </svg>
  );
}

/** SmallInspectionCard action row — 20px (`MaterialIcons` size 20). */
function IconDirectionsSmall() {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden>
      <path fill="#0F75BC" d={DIR_PATH} />
    </svg>
  );
}

function IconMoreVert() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="6" r="2" fill="#454545" />
      <circle cx="12" cy="12" r="2" fill="#454545" />
      <circle cx="12" cy="18" r="2" fill="#454545" />
    </svg>
  );
}

function IconMoreVertSmall() {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="6" r="2" fill="#454545" />
      <circle cx="12" cy="12" r="2" fill="#454545" />
      <circle cx="12" cy="18" r="2" fill="#454545" />
    </svg>
  );
}

function IconRefresh() {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M21 12a9 9 0 0 1-9 9 9 9 0 0 1-6.36-2.64M3 12a9 9 0 0 1 9-9 9 9 0 0 1 6.36 2.64M3 3v6h6M21 21v-6h-6"
        stroke="#0F75BC"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const C = {
  blue500: '#0F75BC',
  blueBorder40: 'rgba(15, 117, 188, 0.4)',
  blueBadge12: 'rgba(15, 117, 188, 0.125)',
  veryLightBlue: '#EAF5FF',
  lightGreyF7: '#F7F7F7',
  white: '#FFFFFF',
  black: '#252525',
  darkerGrey: '#454545',
  darkGrey: '#757575',
  mediumGrey: '#A5A5A5',
  borderGreyE9: '#E9E9E9',
  mercuryGrey: '#E3E3E3',
  greyNeutral100: '#EDEDED',
  lighterGrey: '#D5D5D5',
  blue50: '#F1F9FE',
  chipBorder: '#EFEFEF',
  headerBorderWhite: 'rgba(255, 255, 255, 0.19)',
} as const;

const FILTER_OPTIONS: { key: string; label: string; count: number }[] = [
  { key: 'last_3_months', label: 'Last 3 Months', count: 42 },
  { key: 'recent_3_weeks', label: 'Recent (3 weeks)', count: 18 },
  { key: 'last_week', label: 'Last Week', count: 9 },
  { key: 'yesterday', label: 'Yesterday', count: 3 },
  { key: 'next', label: 'Next', count: 1 },
  { key: 'today', label: 'Today', count: 5 },
  { key: 'tomorrow', label: 'Tomorrow', count: 4 },
  { key: 'this_week', label: 'This Week', count: 12 },
];

const SELECTED_FILTER = 'next';

/** Served from `public/home-proxy/` (user-supplied property shots + app report icon). */
const IMG = {
  largeCard: '/home-proxy/large-inspection.png',
  thumb1: '/home-proxy/thumb-1.png',
  thumb2: '/home-proxy/thumb-2.png',
  reportWriter: '/home-proxy/report-writer.png',
} as const;

const smallCardActionBtn: CSSProperties = {
  width: 32,
  height: 32,
  borderRadius: 4,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  boxSizing: 'border-box',
};

export default function HomeScreenProxyPreview() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: C.lightGreyF7,
        overflow: 'hidden',
        minHeight: 0,
      }}
    >
      {/* AppHeader — backgroundBlue500, menu + office selector */}
      <div
        style={{
          paddingTop: 12,
          minHeight: 56,
          paddingLeft: 16,
          paddingRight: 16,
          paddingBottom: 8,
          background: C.blue500,
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}
      >
        <IconMenu />
        <div
          style={{
            border: `1px solid ${C.headerBorderWhite}`,
            borderRadius: 4,
            minWidth: 120,
            maxWidth: 200,
            height: 36,
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            paddingLeft: 8,
            paddingRight: 4,
          }}
        >
          <span
            style={{
              flex: 1,
              color: C.white,
              fontSize: 16,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              textAlign: 'center',
            }}
          >
            All Offices
          </span>
          <IconChevronDown />
        </div>
      </div>

      {/* SearchBar — white row, pill #F7F7F7, radius 50 */}
      <div
        style={{
          background: C.white,
          padding: 16,
          height: 86,
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          flexShrink: 0,
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            flex: 1,
            background: C.lightGreyF7,
            borderRadius: 999,
            height: '100%',
            maxHeight: 54,
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            paddingLeft: 20,
            paddingRight: 20,
          }}
        >
          <IconSearch />
          <span
            style={{
              flex: 1,
              fontSize: 16,
              fontWeight: 600,
              color: C.mediumGrey,
              marginLeft: 16,
            }}
          >
            Search
          </span>
        </div>
      </div>

      {/* Filters — horizontal pills matching Filters.tsx */}
      <div
        style={{
          paddingTop: 15,
          paddingBottom: 15,
          flexShrink: 0,
          background: 'transparent',
        }}
      >
        <div
          className="home-proxy-filter-scroll"
          style={{
            display: 'flex',
            flexDirection: 'row',
            gap: 4,
            paddingLeft: 12,
            paddingRight: 12,
            overflowX: 'auto',
            scrollbarWidth: 'none',
            alignItems: 'center',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {FILTER_OPTIONS.map(opt => {
            const isSelected = opt.key === SELECTED_FILTER;
            return (
              <div
                key={opt.key}
                style={{
                  flexShrink: 0,
                  minWidth: 100,
                  height: 40,
                  borderRadius: 8,
                  border: `1px solid ${isSelected ? C.blueBorder40 : C.borderGreyE9}`,
                  background: isSelected ? C.veryLightBlue : C.white,
                  paddingLeft: 12,
                  paddingRight: 12,
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: isSelected ? 600 : 400,
                    color: isSelected ? C.blue500 : C.darkerGrey,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {opt.label}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: isSelected ? C.blue500 : C.darkerGrey,
                    background: isSelected ? C.blueBadge12 : C.greyNeutral100,
                    padding: '2px 6px',
                    borderRadius: 10,
                    minWidth: 22,
                    textAlign: 'center',
                  }}
                >
                  {opt.count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main scroll — LargeInspectionCard + section + small cards */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
          paddingLeft: 16,
          paddingRight: 16,
          paddingBottom: 12,
        }}
      >
        {/* LargeInspectionCard — card borderRadius 4, padding 16 */}
        <div
          style={{
            background: C.white,
            borderRadius: 4,
            padding: 16,
            marginBottom: 16,
            boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            <div
              style={{
                padding: '6px 12px',
                borderRadius: 4,
                background: C.veryLightBlue,
                border: `1px solid ${C.blueBorder40}`,
              }}
            >
              <span style={{ fontSize: 14, color: C.blue500 }}>Monday, Apr 24</span>
            </div>
            <span style={{ fontSize: 14, color: C.darkerGrey, marginLeft: 12 }}>
              2:00 PM – 3:00 PM
            </span>
          </div>

          <img
            src={IMG.largeCard}
            alt=""
            style={{
              width: '100%',
              height: 200,
              borderRadius: 8,
              objectFit: 'cover',
              display: 'block',
              background: '#dddddd',
            }}
          />

          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              marginTop: 12,
            }}
          >
            <div style={{ flex: 1, marginRight: 12 }}>
              <div style={{ fontSize: 18, color: C.darkerGrey, lineHeight: 1.3 }}>
                123 Main Street
              </div>
              <div style={{ fontSize: 18, color: C.darkerGrey, marginTop: 2 }}>
                Springfield, ST 12345
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'row', gap: 8 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 4,
                  background: C.veryLightBlue,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18,
                }}
                title="Directions"
              >
                <IconDirections />
              </div>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 4,
                  background: C.white,
                  border: `1px solid ${C.borderGreyE9}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="More"
              >
                <IconMoreVert />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 12 }}>
            <span
              style={{
                fontSize: 12,
                padding: '2px 6px',
                borderRadius: 4,
                border: `1px solid ${C.lighterGrey}`,
                color: C.darkerGrey,
              }}
            >
              Order #1001
            </span>
            <span
              style={{
                fontSize: 12,
                padding: '2px 8px',
                borderRadius: 4,
                background: C.veryLightBlue,
                color: C.blue500,
                fontWeight: 600,
              }}
            >
              Scheduled
            </span>
          </div>

          <div
            style={{
              marginTop: 20,
              height: 48,
              borderRadius: 8,
              background: C.blue500,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: C.white,
              fontSize: 16,
              fontWeight: 700,
            }}
          >
            Write report
          </div>
        </div>

        {/* Section header — HomeScreen sectionHeader */}
        <div
          style={{
            paddingTop: 16,
            paddingBottom: 4,
            paddingRight: 0,
            background: C.lightGreyF7,
            marginLeft: -16,
            marginRight: -16,
            paddingLeft: 16,
            marginBottom: 8,
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 600, color: C.black }}>Tomorrow</span>
        </div>

        {/* SmallInspectionCard proxies — thumbnails + directions / report writer / overflow */}
        {(
          [
            { thumb: IMG.thumb1, time: '9:30 AM', client: 'Jane D.', address: '456 Oak Ave, Portland, OR' },
            { thumb: IMG.thumb2, time: '11:00 AM', client: 'Acme Realty', address: '789 Pine Rd, Portland, OR' },
          ] as const
        ).map(row => (
          <div
            key={row.client}
            style={{
              background: C.white,
              padding: 12,
              marginBottom: 8,
              borderRadius: 4,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
              <div
                style={{
                  width: 35,
                  height: 35,
                  borderRadius: 4,
                  marginRight: 8,
                  flexShrink: 0,
                  overflow: 'hidden',
                  background: C.lighterGrey,
                }}
              >
                <img
                  src={row.thumb}
                  alt=""
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  height: 35,
                  borderRadius: 4,
                  background: C.lightGreyF7,
                  border: `1px solid ${C.chipBorder}`,
                  paddingLeft: 6,
                  paddingRight: 6,
                }}
              >
                <span style={{ fontSize: 13, color: C.darkerGrey, fontWeight: 600 }}>{row.time}</span>
              </div>
              <div style={{ marginLeft: 'auto', display: 'flex', flexDirection: 'row', gap: 4 }}>
                <div
                  style={{
                    ...smallCardActionBtn,
                    border: '1px solid #D9EEFC',
                    background: C.blue50,
                  }}
                  title="Directions"
                >
                  <IconDirectionsSmall />
                </div>
                <div
                  style={{
                    ...smallCardActionBtn,
                    border: `1px solid ${C.greyNeutral100}`,
                    background: C.white,
                  }}
                  title="Report writer"
                >
                  <img
                    src={IMG.reportWriter}
                    width={20}
                    height={20}
                    alt=""
                    style={{ display: 'block', objectFit: 'contain' }}
                  />
                </div>
                <div
                  style={{
                    ...smallCardActionBtn,
                    border: `1px solid ${C.greyNeutral100}`,
                    background: C.lightGreyF7,
                  }}
                  title="More options"
                >
                  <IconMoreVertSmall />
                </div>
              </div>
            </div>
            <div style={{ marginTop: 10, fontSize: 16, color: C.black, fontWeight: 600 }}>{row.client}</div>
            <div style={{ marginTop: 4, fontSize: 14, color: C.darkGrey }}>{row.address}</div>
          </div>
        ))}
      </div>

      {/* LastSyncFooter */}
      <div style={{ flexShrink: 0, padding: '0 12px 10px' }}>
        <div
          style={{
            border: `1px solid ${C.lighterGrey}`,
            borderRadius: 5,
            padding: 12,
            background: C.greyNeutral100,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <div style={{ flex: 1, paddingLeft: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: C.black }}>Last sync</div>
              <div style={{ fontSize: 12, color: C.darkGrey, marginTop: 2 }}>Apr 24, 2:30 PM</div>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                padding: '8px 12px',
                gap: 8,
              }}
            >
              <IconRefresh />
              <span style={{ color: C.blue500, fontSize: 14, fontWeight: 700 }}>SYNC</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
