// Modern Design System for LabelCheck
export const theme = {
  colors: {
    // Primary colors
    primary: '#6366f1',
    primaryLight: '#818cf8',
    primaryDark: '#4f46e5',

    // Secondary colors
    secondary: '#f59e0b',
    secondaryLight: '#fbbf24',
    secondaryDark: '#d97706',

    // Success colors
    success: '#10b981',
    successLight: '#34d399',
    successDark: '#059669',

    // Warning colors
    warning: '#f59e0b',
    warningLight: '#fbbf24',
    warningDark: '#d97706',

    // Error colors
    error: '#ef4444',
    errorLight: '#f87171',
    errorDark: '#dc2626',

    // Neutral colors
    white: '#ffffff',
    gray50: '#f8fafc',
    gray100: '#f1f5f9',
    gray200: '#e2e8f0',
    gray300: '#cbd5e1',
    gray400: '#94a3b8',
    gray500: '#64748b',
    gray600: '#475569',
    gray700: '#334155',
    gray800: '#1e293b',
    gray900: '#0f172a',
    black: '#000000',

    // Background colors
    background: '#f8fafc',
    surface: '#ffffff',
    surfaceHover: '#f1f5f9',

    // Text colors
    textPrimary: '#1e293b',
    textSecondary: '#64748b',
    textTertiary: '#94a3b8',
    textInverse: '#ffffff',

    // Border colors
    border: '#e2e8f0',
    borderLight: '#f1f5f9',
    borderDark: '#cbd5e1',
  },

  typography: {
    // Font sizes
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,

    // Font weights
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,

    // Line heights
    tight: 1.25,
    lineHeight: 1.5,
    relaxed: 1.75,
  },

  spacing: {
    // Spacing scale
    0: 0,
    1: 4,
    2: 8,
    3: 12,
    4: 16,
    5: 20,
    6: 24,
    7: 28,
    8: 32,
    9: 36,
    10: 40,
    12: 48,
    16: 64,
    20: 80,
    24: 96,
  },

  borderRadius: {
    none: 0,
    sm: 4,
    base: 8,
    md: 12,
    lg: 16,
    xl: 20,
    '2xl': 24,
    full: 9999,
  },

  shadows: {
    sm: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    base: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 4,
    },
    lg: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 16,
      elevation: 8,
    },
    xl: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.2,
      shadowRadius: 24,
      elevation: 12,
    },
  },

  // Component-specific styles
  components: {
    card: {
      backgroundColor: '#ffffff',
      borderRadius: 16,
      padding: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 4,
    },

    button: {
      primary: {
        backgroundColor: '#6366f1',
        borderRadius: 12,
        paddingVertical: 16,
        paddingHorizontal: 24,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
      },

      secondary: {
        backgroundColor: '#ffffff',
        borderRadius: 12,
        paddingVertical: 16,
        paddingHorizontal: 24,
        borderWidth: 2,
        borderColor: '#6366f1',
        alignItems: 'center',
        justifyContent: 'center',
      },

      outline: {
        backgroundColor: 'transparent',
        borderRadius: 12,
        paddingVertical: 16,
        paddingHorizontal: 24,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        alignItems: 'center',
        justifyContent: 'center',
      },
    },

    input: {
      backgroundColor: '#f8fafc',
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 16,
      fontSize: 16,
      color: '#1e293b',
      borderWidth: 1,
      borderColor: '#e2e8f0',
    },

    tab: {
      active: {
        borderBottomWidth: 2,
        borderBottomColor: '#6366f1',
      },
    },
  },
};

// ─── Compliance (DepEd GREEN / YELLOW / RED) ──────────────────────────
// One vocabulary and one palette for every screen. The shades are dark enough for
// white text (≥ 4.5:1 contrast, WCAG AA).
export const complianceColors = {
  GREEN: '#047857',
  YELLOW: '#b45309',
  RED: '#b91c1c',
  UNKNOWN: '#64748b',
};

export const getComplianceColor = (compliance: string) =>
  complianceColors[compliance as keyof typeof complianceColors] ??
  complianceColors.UNKNOWN;

/** Translation key for the DepEd label: "Always available" / "Sometimes available" / "Not allowed". */
export const getComplianceLabelKey = (compliance: string) => {
  switch (compliance) {
    case 'GREEN':
      return 'alwaysAvailable';
    case 'YELLOW':
      return 'sometimesAvailable';
    case 'RED':
      return 'notAllowed';
    default:
      return 'noData';
  }
};

/** Ionicons name for a compliance status (paired with text, never shown alone). */
export const getComplianceIcon = (compliance: string) => {
  switch (compliance) {
    case 'GREEN':
      return 'checkmark-circle';
    case 'YELLOW':
      return 'alert-circle';
    case 'RED':
      return 'close-circle';
    default:
      return 'help-circle';
  }
};

export const getComplianceEmoji = (compliance: string) => {
  switch (compliance) {
    case 'GREEN':
      return '✅';
    case 'YELLOW':
      return '⚠️';
    case 'RED':
      return '❌';
    default:
      return '❓';
  }
};

export default theme;
