import { MacroRecipe, WatermarkZone } from '../types/editor';

export const PREDEFINED_MACROS: MacroRecipe[] = [
  // ==========================================
  // 1. SOCIAL & VIRAL SHORTS (6 Macros)
  // ==========================================
  {
    id: 'tiktok_repurpose',
    name: 'TikTok & Reels Clean Repurpose',
    tagline: '9:16 Vertical Crop + Dual Watermark Inpaint + Pop Grade',
    category: 'social',
    iconName: 'Smartphone',
    badgeColor: 'text-pink-400 border-pink-500/40 bg-pink-950/40',
    description:
      'Instantly readies landscape or square videos for TikTok, Reels & Shorts by cropping to 9:16, applying dual-corner inpaint covers for creator watermarks, boosting vocal audio, and adding punchy color contrast.',
    actionsSummary: [
      'Crop to 9:16 Vertical Format',
      'Dual-zone Watermark Covers (Top-Left Blur & Bottom-Right Inpaint)',
      '140% Audio Volume Boost with Speech Clarity EQ',
      'Color Grade: Vivid (+12% Contrast, +22% Saturation)',
      'Auto-trim 3% edge border artifacts',
    ],
    apply: ({ duration, videoWidth, videoHeight }) => {
      const d = duration || 10;
      const targetAspect = 9 / 16;
      const sourceAspect = (videoWidth || 16) / (videoHeight || 9);
      let cropW = 100;
      let cropX = 0;

      if (sourceAspect > targetAspect) {
        cropW = Math.round((targetAspect / sourceAspect) * 100);
        cropX = Math.round((100 - cropW) / 2);
      }

      const zones: WatermarkZone[] = [
        {
          id: `wm_macro_tt1_${Date.now()}`,
          name: 'Top-Left Creator Handle Cover',
          type: 'blur',
          shape: 'rect',
          x: 6,
          y: 7,
          width: 42,
          height: 6.5,
          blurStrength: 26,
          mosaicSize: 14,
          inpaintDirection: 'auto',
          solidColor: '#000000',
          solidOpacity: 0.9,
          solidRadius: 8,
          text: '',
          textColor: '#ffffff',
          textBgColor: '#000000',
          fontSize: 16,
          fontWeight: 'bold',
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          startTime: 0,
          endTime: d,
          isActive: true,
        },
        {
          id: `wm_macro_tt2_${Date.now()}`,
          name: 'Bottom-Right Watermark Inpaint',
          type: 'inpaint',
          shape: 'rect',
          x: 52,
          y: 86,
          width: 42,
          height: 7,
          blurStrength: 20,
          mosaicSize: 14,
          inpaintDirection: 'bilateral',
          solidColor: '#000000',
          solidOpacity: 0.9,
          solidRadius: 8,
          text: '',
          textColor: '#ffffff',
          textBgColor: '#000000',
          fontSize: 16,
          fontWeight: 'bold',
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          startTime: 0,
          endTime: d,
          isActive: true,
        },
      ];

      return {
        mode: 'editor',
        targetTab: 'crop',
        crop: {
          enabled: true,
          aspectRatio: '9:16',
          x: cropX,
          y: 0,
          width: cropW,
          height: 100,
          zoom: 1,
          panX: 0,
          panY: 0,
        },
        zones,
        filters: {
          preset: 'vivid',
          brightness: 104,
          contrast: 112,
          saturation: 122,
          sepia: 0,
          hueRotate: 0,
          blur: 0,
          temperature: 2,
          tint: 0,
          vibrance: 16,
        },
        audio: {
          volume: 1.4,
          isMuted: false,
          eqPreset: 'vocal_boost',
        },
      };
    },
  },

  {
    id: 'youtube_shorts_blur',
    name: 'YouTube Shorts Frame & Backdrop',
    tagline: '16:9 to 9:16 Reframe + Blurred Video Backdrop + Hook Title',
    category: 'social',
    iconName: 'Maximize',
    badgeColor: 'text-cyan-400 border-cyan-500/40 bg-cyan-950/40',
    description:
      'Fits standard widescreen YouTube videos into vertical 9:16 shorts without cropping off the sides by generating an aesthetic gaussian blurred video backdrop with retention text.',
    actionsSummary: [
      'Framed 9:16 aspect ratio with 28px Blurred Video Backdrop fill',
      'Adds animated top hook text banner ("WAIT FOR IT 👇")',
      'Speed boosted to 1.05x for heightened retention',
      'Audio volume normalized to 125%',
    ],
    apply: ({ duration, currentTime }) => {
      const d = duration || 10;
      return {
        mode: 'editor',
        targetTab: 'background',
        crop: {
          enabled: true,
          aspectRatio: '9:16',
          x: 0,
          y: 0,
          width: 100,
          height: 100,
          zoom: 1,
          panX: 0,
          panY: 0,
        },
        background: {
          type: 'blur_video',
          blurAmount: 28,
          color: '#000000',
          gradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
        },
        settings: {
          playbackRate: 1.05,
        },
        texts: [
          {
            id: `txt_macro_hook_${Date.now()}`,
            text: 'WAIT FOR IT 👇',
            x: 50,
            y: 14,
            fontSize: 26,
            fontFamily: 'Anton, sans-serif',
            color: '#facc15',
            fontWeight: '900',
            strokeColor: '#000000',
            strokeWidth: 5,
            glowColor: '#ca8a04',
            glowBlur: 12,
            animation: 'pop_bounce',
            startTime: currentTime,
            endTime: Math.min(d, currentTime + 4.5),
            isActive: true,
          },
        ],
        audio: {
          volume: 1.25,
          isMuted: false,
          eqPreset: 'vocal_boost',
        },
      };
    },
  },

  {
    id: 'instagram_portrait_4_5',
    name: 'Instagram 4:5 Feed Portrait',
    tagline: '4:5 Aspect Ratio + Warm Glow + Bottom Watermark Cover',
    category: 'social',
    iconName: 'Smartphone',
    badgeColor: 'text-rose-400 border-rose-500/40 bg-rose-950/40',
    description:
      'Maximizes vertical screen estate on Instagram Feed without full story cropping by framing to 4:5 ratio with golden warm skin tones and handle blur patch.',
    actionsSummary: [
      '4:5 Vertical Feed Portrait Frame',
      'Bottom-Right watermark / account handle blur patch',
      'Warm golden color grade (temp +10, vibrance +14)',
      'Audio leveled to 115% clarity',
    ],
    apply: ({ duration, videoWidth, videoHeight }) => {
      const d = duration || 10;
      const targetAspect = 4 / 5;
      const sourceAspect = (videoWidth || 16) / (videoHeight || 9);
      let cropW = 100;
      let cropX = 0;

      if (sourceAspect > targetAspect) {
        cropW = Math.round((targetAspect / sourceAspect) * 100);
        cropX = Math.round((100 - cropW) / 2);
      }

      return {
        mode: 'editor',
        targetTab: 'crop',
        crop: {
          enabled: true,
          aspectRatio: '4:5',
          x: cropX,
          y: 0,
          width: cropW,
          height: 100,
          zoom: 1,
          panX: 0,
          panY: 0,
        },
        zones: [
          {
            id: `wm_insta_${Date.now()}`,
            name: 'Bottom Brand Cover',
            type: 'blur',
            shape: 'pill',
            x: 60,
            y: 88,
            width: 36,
            height: 6,
            blurStrength: 22,
            mosaicSize: 14,
            inpaintDirection: 'auto',
            solidColor: '#000000',
            solidOpacity: 0.9,
            solidRadius: 8,
            text: '',
            textColor: '#fff',
            textBgColor: '#000',
            fontSize: 16,
            fontWeight: 'bold',
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            startTime: 0,
            endTime: d,
            isActive: true,
          },
        ],
        filters: {
          preset: 'warm',
          brightness: 104,
          contrast: 108,
          saturation: 114,
          sepia: 2,
          hueRotate: 0,
          blur: 0,
          temperature: 12,
          tint: 4,
          vibrance: 14,
        },
        audio: {
          volume: 1.15,
          isMuted: false,
          eqPreset: 'vocal_boost',
        },
      };
    },
  },

  {
    id: 'meme_top_caption_header',
    name: 'Meme Video Header Banner',
    tagline: '1:1 Square Frame + White Caption Box + Bold Hook Text',
    category: 'social',
    iconName: 'Tv',
    badgeColor: 'text-yellow-400 border-yellow-500/40 bg-yellow-950/40',
    description:
      'Creates viral meme videos by placing raw footage inside a 1:1 square canvas with a clean white letterbox top header and bold Anton font caption text.',
    actionsSummary: [
      '1:1 Square Post Framing with 22% Top Offset',
      'Solid White Header canvas backdrop',
      'Adds classic meme headline banner ("POV: WHEN THE CODE WORKS 🤯")',
      'Boosts audio volume to 135%',
    ],
    apply: ({ duration, currentTime }) => {
      const d = duration || 10;
      return {
        mode: 'editor',
        targetTab: 'text',
        crop: {
          enabled: true,
          aspectRatio: '1:1',
          x: 0,
          y: 0,
          width: 100,
          height: 100,
          zoom: 0.85,
          panX: 0,
          panY: 8,
        },
        background: {
          type: 'solid',
          color: '#ffffff',
          gradient: 'linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%)',
          blurAmount: 20,
        },
        texts: [
          {
            id: `txt_meme_${Date.now()}`,
            text: 'POV: WHEN THE CODE WORKS ON FIRST TRY 🚀',
            x: 50,
            y: 8,
            fontSize: 20,
            fontFamily: 'Anton, sans-serif',
            color: '#0f172a',
            fontWeight: '900',
            strokeColor: '#ffffff',
            strokeWidth: 2,
            animation: 'none',
            startTime: currentTime,
            endTime: Math.min(d, currentTime + 6.0),
            isActive: true,
          },
        ],
        audio: {
          volume: 1.35,
          isMuted: false,
          eqPreset: 'vocal_boost',
        },
      };
    },
  },

  {
    id: 'reaction_creator_frame',
    name: 'Reaction & Commentary Master',
    tagline: '9:16 Reframe + Top "REACTION" Badge + Vocal EQ',
    category: 'social',
    iconName: 'Flame',
    badgeColor: 'text-amber-400 border-amber-500/40 bg-amber-950/40',
    description:
      'Prepares reaction footage by adding an animated "GENUINE REACTION 😱" top hook, boosting voice dialogue while keeping background audio balanced.',
    actionsSummary: [
      'Framed 9:16 vertical video ratio',
      'Pulsing top creator badge overlay',
      'Speech EQ dialog boost (+5dB speech presence)',
      '120% Master volume level',
    ],
    apply: ({ duration, currentTime }) => {
      const d = duration || 10;
      return {
        mode: 'editor',
        targetTab: 'text',
        crop: {
          enabled: true,
          aspectRatio: '9:16',
          x: 0,
          y: 0,
          width: 100,
          height: 100,
          zoom: 1,
          panX: 0,
          panY: 0,
        },
        background: {
          type: 'blur_video',
          blurAmount: 25,
          color: '#000000',
          gradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
        },
        texts: [
          {
            id: `txt_react_${Date.now()}`,
            text: 'LIVE REACTION 😱🔥',
            x: 50,
            y: 12,
            fontSize: 24,
            fontFamily: 'Montserrat, sans-serif',
            color: '#ef4444',
            fontWeight: '900',
            strokeColor: '#000000',
            strokeWidth: 4,
            glowColor: '#b91c1c',
            glowBlur: 14,
            animation: 'pulse',
            startTime: currentTime,
            endTime: Math.min(d, currentTime + 5),
            isActive: true,
          },
        ],
        audio: {
          volume: 1.25,
          isMuted: false,
          eqPreset: 'vocal_boost',
        },
      };
    },
  },

  {
    id: 'twitter_x_clean_mute',
    name: 'X / Twitter Auto-Mute Clip',
    tagline: '16:9 Landscape + Muted Audio + High Sharpness',
    category: 'social',
    iconName: 'Scissors',
    badgeColor: 'text-neutral-300 border-neutral-600 bg-neutral-900',
    description:
      'Formats videos for fast, lightweight auto-play on X / Twitter feeds by muting audio track, maximizing clarity, and trimming edge letterbox artifacts.',
    actionsSummary: [
      '16:9 Clean Widescreen crop',
      'Audio track muted for auto-play feed consumption',
      'Sharpness & contrast boosted (+15%)',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'crop',
        crop: {
          enabled: true,
          aspectRatio: '16:9',
          x: 0,
          y: 0,
          width: 100,
          height: 100,
          zoom: 1,
          panX: 0,
          panY: 0,
        },
        filters: {
          preset: 'normal',
          brightness: 102,
          contrast: 114,
          saturation: 108,
          sepia: 0,
          hueRotate: 0,
          blur: 0,
          temperature: 0,
          tint: 0,
          vibrance: 8,
        },
        audio: {
          volume: 0,
          isMuted: true,
          eqPreset: 'flat',
        },
      };
    },
  },

  // ==========================================
  // 2. CINEMATIC & FILM LOOKS (5 Macros)
  // ==========================================
  {
    id: 'cinematic_anamorphic',
    name: '2.39:1 Cinematic Film Look',
    tagline: 'Anamorphic Letterbox + Teal & Orange Grade + Film Grain',
    category: 'cinematic',
    iconName: 'Film',
    badgeColor: 'text-amber-400 border-amber-500/40 bg-amber-950/40',
    description:
      'Gives raw smartphone footage an authentic Hollywood cinema look with 2.39:1 widescreen framing, subtle 18% 35mm grain, anamorphic lens vignette, and teal-orange contrast grading.',
    actionsSummary: [
      '2.39:1 Anamorphic Widescreen Aspect Framing',
      'Teal & Orange Hollywood Color Grade (Contrast 118%, Saturation 94%)',
      '18% 35mm Film Grain + 24% Lens Vignette + 16% Bloom',
      'Deep Bass Audio EQ (+3dB low end warmth)',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'effects',
        crop: {
          enabled: true,
          aspectRatio: 'free',
          x: 0,
          y: 11,
          width: 100,
          height: 78,
          zoom: 1,
          panX: 0,
          panY: 0,
        },
        background: {
          type: 'solid',
          color: '#000000',
          gradient: 'linear-gradient(180deg, #000 0%, #000 100%)',
          blurAmount: 20,
        },
        filters: {
          preset: 'teal_orange',
          brightness: 98,
          contrast: 118,
          saturation: 94,
          sepia: 4,
          hueRotate: -4,
          blur: 0,
          temperature: -4,
          tint: 5,
          vibrance: -5,
        },
        effects: {
          vignette: 24,
          filmGrain: 18,
          bloom: 16,
          chromaticAberration: 6,
          scanlines: false,
          invert: false,
        },
        audio: {
          volume: 1.1,
          isMuted: false,
          eqPreset: 'bass_boost',
        },
      };
    },
  },

  {
    id: 'hollywood_noir_bw',
    name: 'Film Noir Black & White',
    tagline: 'High-Contrast B&W + 35mm Heavy Grain + Low-Pass Audio',
    category: 'cinematic',
    iconName: 'Camera',
    badgeColor: 'text-neutral-300 border-neutral-600 bg-neutral-900',
    description:
      'Emulates 1940s classic cinema noir with desaturated monochrome, deep pitch-black shadows, 38% silver halide grain, and a vintage acoustic curve.',
    actionsSummary: [
      'High Contrast Noir Monochrome (Saturation 0%, Contrast 140%)',
      '38% Authentic 35mm Silver Halide Film Grain',
      '32% Lens Vignette for tunnel focus',
      'Low-pass telephone vintage radio EQ curve',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'filters',
        filters: {
          preset: 'noir',
          brightness: 96,
          contrast: 140,
          saturation: 0,
          sepia: 0,
          hueRotate: 0,
          blur: 0,
          temperature: 0,
          tint: 0,
          vibrance: -50,
        },
        effects: {
          filmGrain: 38,
          vignette: 32,
          bloom: 8,
          chromaticAberration: 0,
          scanlines: false,
          invert: false,
        },
        audio: {
          volume: 1.0,
          isMuted: false,
          eqPreset: 'lofi_radio',
        },
      };
    },
  },

  {
    id: 'wes_anderson_pastel',
    name: 'Pastel Symmetry Dream',
    tagline: 'Symmetrical 1:1 Post + Warm Pastel Curves + Lens Bloom',
    category: 'cinematic',
    iconName: 'Sparkles',
    badgeColor: 'text-amber-300 border-amber-400/40 bg-amber-950/40',
    description:
      'Transforms footage into an artistic storybook world with saturated pastel yellow and pink tones, centered 1:1 square framing, and radiant lens bloom.',
    actionsSummary: [
      'Centered 1:1 Square Framing',
      'Warm Pastel Color Grade (+22 Temp, +8 Tint, +18 Saturation)',
      '24% Radiant Lens Bloom highlight softness',
      'Acoustic flat audio profile',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'effects',
        crop: {
          enabled: true,
          aspectRatio: '1:1',
          x: 18,
          y: 0,
          width: 64,
          height: 100,
          zoom: 1,
          panX: 0,
          panY: 0,
        },
        filters: {
          preset: 'warm',
          brightness: 106,
          contrast: 104,
          saturation: 118,
          sepia: 6,
          hueRotate: 4,
          blur: 0,
          temperature: 22,
          tint: 8,
          vibrance: 15,
        },
        effects: {
          bloom: 24,
          filmGrain: 10,
          vignette: 12,
          chromaticAberration: 0,
          scanlines: false,
          invert: false,
        },
        audio: {
          volume: 1.05,
          isMuted: false,
          eqPreset: 'flat',
        },
      };
    },
  },

  {
    id: 'blockbuster_action_trailer',
    name: 'Action Movie Trailer Grade',
    tagline: '21:9 Ultra Widescreen + High Vibrance + Sub-Bass Rumble',
    category: 'cinematic',
    iconName: 'Zap',
    badgeColor: 'text-blue-400 border-blue-500/40 bg-blue-950/40',
    description:
      'Gives intense energy to trailers and montages with 21:9 letterboxed cinema bars, steel blue color grading, chromatic lens shift, and explosive bass boost.',
    actionsSummary: [
      '21:9 Cinematic Widescreen Letterbox',
      'Cold Steel Action Movie Grade (Contrast 125%, Vibrance +24)',
      '14% Chromatic Aberration edge fringe',
      'Sub-Bass Audio Boost (+6dB low end rumble)',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'filters',
        crop: {
          enabled: true,
          aspectRatio: '21:9',
          x: 0,
          y: 8,
          width: 100,
          height: 84,
          zoom: 1,
          panX: 0,
          panY: 0,
        },
        background: {
          type: 'solid',
          color: '#000000',
          gradient: 'linear-gradient(180deg, #000 0%, #000 100%)',
          blurAmount: 20,
        },
        filters: {
          preset: 'cold_steel',
          brightness: 102,
          contrast: 125,
          saturation: 105,
          sepia: 0,
          hueRotate: 0,
          blur: 0,
          temperature: -14,
          tint: -2,
          vibrance: 24,
        },
        effects: {
          chromaticAberration: 14,
          vignette: 26,
          filmGrain: 14,
          bloom: 12,
          scanlines: false,
          invert: false,
        },
        audio: {
          volume: 1.3,
          isMuted: false,
          eqPreset: 'bass_boost',
        },
      };
    },
  },

  {
    id: 'golden_hour_sunset',
    name: 'Golden Hour Dream',
    tagline: 'Sunset Amber Palette + Radiant Bloom + Soft Grain',
    category: 'cinematic',
    iconName: 'Sun',
    badgeColor: 'text-amber-400 border-amber-500/40 bg-amber-950/40',
    description:
      'Simulates magic-hour golden light across daylight footage with rich warm amber highlights, softened lens glow, and subtle organic texture.',
    actionsSummary: [
      'Sunset Glow Grade (+30 Temp, +10 Tint, +18 Saturation)',
      '28% Lens Bloom highlight dispersion',
      '14% Organic Film Grain',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'filters',
        filters: {
          preset: 'sunset',
          brightness: 105,
          contrast: 108,
          saturation: 118,
          sepia: 8,
          hueRotate: -2,
          blur: 0,
          temperature: 30,
          tint: 10,
          vibrance: 20,
        },
        effects: {
          bloom: 28,
          filmGrain: 14,
          vignette: 18,
          chromaticAberration: 4,
          scanlines: false,
          invert: false,
        },
      };
    },
  },

  // ==========================================
  // 3. PRIVACY & SECURITY SHIELDS (4 Macros)
  // ==========================================
  {
    id: 'privacy_telemetry_shield',
    name: 'Privacy & Sensor Shield',
    tagline: 'Auto Blur GPS Coordinates, Timestamp, and Face/Plate',
    category: 'privacy',
    iconName: 'Shield',
    badgeColor: 'text-emerald-400 border-emerald-500/40 bg-emerald-950/40',
    description:
      'Instantly protects anonymity for dashcams, bodycams, and drone recordings by applying blur shields to corner telemetry dates/GPS data and a center mosaic sensor patch.',
    actionsSummary: [
      'Top-Right Telemetry Date / Timestamp Blur Cover',
      'Bottom-Left GPS Coordinates / Speedometer Blur Cover',
      'Center Dynamic 18px Mosaic Sensor Censor Patch',
      'Audio volume lowered by 20% to prevent voice identification',
    ],
    apply: ({ duration }) => {
      const d = duration || 10;
      const zones: WatermarkZone[] = [
        {
          id: `wm_priv_time_${Date.now()}`,
          name: 'Top-Right Date/Timestamp Censor',
          type: 'blur',
          shape: 'rect',
          x: 58,
          y: 5,
          width: 38,
          height: 7,
          blurStrength: 32,
          mosaicSize: 14,
          inpaintDirection: 'auto',
          solidColor: '#000000',
          solidOpacity: 0.9,
          solidRadius: 8,
          text: '',
          textColor: '#ffffff',
          textBgColor: '#000000',
          fontSize: 16,
          fontWeight: 'bold',
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          startTime: 0,
          endTime: d,
          isActive: true,
        },
        {
          id: `wm_priv_gps_${Date.now()}`,
          name: 'Bottom-Left GPS & Telemetry Censor',
          type: 'blur',
          shape: 'rect',
          x: 4,
          y: 86,
          width: 44,
          height: 8,
          blurStrength: 32,
          mosaicSize: 14,
          inpaintDirection: 'auto',
          solidColor: '#000000',
          solidOpacity: 0.9,
          solidRadius: 8,
          text: '',
          textColor: '#ffffff',
          textBgColor: '#000000',
          fontSize: 16,
          fontWeight: 'bold',
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          startTime: 0,
          endTime: d,
          isActive: true,
        },
        {
          id: `wm_priv_face_${Date.now()}`,
          name: 'Center Identity / License Plate Mosaic',
          type: 'mosaic',
          shape: 'circle',
          x: 38,
          y: 35,
          width: 24,
          height: 24,
          blurStrength: 20,
          mosaicSize: 18,
          inpaintDirection: 'auto',
          solidColor: '#000000',
          solidOpacity: 0.9,
          solidRadius: 8,
          text: '',
          textColor: '#ffffff',
          textBgColor: '#000000',
          fontSize: 16,
          fontWeight: 'bold',
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          startTime: 0,
          endTime: d,
          isActive: true,
        },
      ];

      return {
        mode: 'editor',
        targetTab: 'watermarks',
        zones,
        audio: {
          volume: 0.8,
          isMuted: false,
          eqPreset: 'lofi_radio',
        },
      };
    },
  },

  {
    id: 'all_four_corners_shield',
    name: 'All 4 Corners Clean Eraser',
    tagline: 'Blurs All 4 Video Corners for Multi-Platform Reposts',
    category: 'privacy',
    iconName: 'Shield',
    badgeColor: 'text-indigo-400 border-indigo-500/40 bg-indigo-950/40',
    description:
      'Applies 4 coordinated watermark blur zones to every corner of your video simultaneously, erasing TikTok handles, app logos, usernames, and timestamp overlays in 1 tap.',
    actionsSummary: [
      'Top-Left Watermark Blur Box (40% × 7%)',
      'Top-Right Watermark Blur Box (40% × 7%)',
      'Bottom-Left Handle Blur Box (40% × 7%)',
      'Bottom-Right Logo Inpaint Box (40% × 7%)',
    ],
    apply: ({ duration }) => {
      const d = duration || 10;
      const zones: WatermarkZone[] = [
        {
          id: `wm_c1_${Date.now()}`,
          name: 'Top-Left Corner Erase',
          type: 'blur',
          shape: 'rect',
          x: 4,
          y: 4,
          width: 38,
          height: 7,
          blurStrength: 24,
          mosaicSize: 14,
          inpaintDirection: 'auto',
          solidColor: '#000',
          solidOpacity: 0.9,
          solidRadius: 6,
          text: '',
          textColor: '#fff',
          textBgColor: '#000',
          fontSize: 14,
          fontWeight: 'bold',
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          startTime: 0,
          endTime: d,
          isActive: true,
        },
        {
          id: `wm_c2_${Date.now()}`,
          name: 'Top-Right Corner Erase',
          type: 'blur',
          shape: 'rect',
          x: 58,
          y: 4,
          width: 38,
          height: 7,
          blurStrength: 24,
          mosaicSize: 14,
          inpaintDirection: 'auto',
          solidColor: '#000',
          solidOpacity: 0.9,
          solidRadius: 6,
          text: '',
          textColor: '#fff',
          textBgColor: '#000',
          fontSize: 14,
          fontWeight: 'bold',
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          startTime: 0,
          endTime: d,
          isActive: true,
        },
        {
          id: `wm_c3_${Date.now()}`,
          name: 'Bottom-Left Corner Erase',
          type: 'blur',
          shape: 'rect',
          x: 4,
          y: 88,
          width: 38,
          height: 7,
          blurStrength: 24,
          mosaicSize: 14,
          inpaintDirection: 'auto',
          solidColor: '#000',
          solidOpacity: 0.9,
          solidRadius: 6,
          text: '',
          textColor: '#fff',
          textBgColor: '#000',
          fontSize: 14,
          fontWeight: 'bold',
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          startTime: 0,
          endTime: d,
          isActive: true,
        },
        {
          id: `wm_c4_${Date.now()}`,
          name: 'Bottom-Right Inpaint Erase',
          type: 'inpaint',
          shape: 'rect',
          x: 58,
          y: 88,
          width: 38,
          height: 7,
          blurStrength: 24,
          mosaicSize: 14,
          inpaintDirection: 'bilateral',
          solidColor: '#000',
          solidOpacity: 0.9,
          solidRadius: 6,
          text: '',
          textColor: '#fff',
          textBgColor: '#000',
          fontSize: 14,
          fontWeight: 'bold',
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          startTime: 0,
          endTime: d,
          isActive: true,
        },
      ];

      return {
        mode: 'editor',
        targetTab: 'watermarks',
        zones,
      };
    },
  },

  {
    id: 'witness_protection_censor',
    name: 'Witness Protection Censor',
    tagline: 'Facial Mosaic Censor + Name Inpaint + Voice Distortion',
    category: 'privacy',
    iconName: 'Shield',
    badgeColor: 'text-rose-400 border-rose-500/40 bg-rose-950/40',
    description:
      'Complete anonymity protocol for whistleblowers, interviews, and sensitive footage by pixelating faces, blacking out name badges, and voice-masking dialogue.',
    actionsSummary: [
      'Center 22px High-Density Identity Mosaic Patch',
      'Solid Black Lower-Third Name Badge Redaction Tape',
      'Voice distortion EQ (lo-fi bandpass cut for vocal anonymity)',
    ],
    apply: ({ duration }) => {
      const d = duration || 10;
      return {
        mode: 'editor',
        targetTab: 'watermarks',
        zones: [
          {
            id: `wm_wit_face_${Date.now()}`,
            name: 'Subject Face Pixelate',
            type: 'mosaic',
            shape: 'circle',
            x: 35,
            y: 20,
            width: 30,
            height: 30,
            blurStrength: 20,
            mosaicSize: 22,
            inpaintDirection: 'auto',
            solidColor: '#000',
            solidOpacity: 1,
            solidRadius: 8,
            text: '',
            textColor: '#fff',
            textBgColor: '#000',
            fontSize: 14,
            fontWeight: 'bold',
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            startTime: 0,
            endTime: d,
            isActive: true,
          },
          {
            id: `wm_wit_name_${Date.now()}`,
            name: 'Name & Affiliation Redaction',
            type: 'solid',
            shape: 'rect',
            x: 20,
            y: 80,
            width: 60,
            height: 8,
            blurStrength: 20,
            mosaicSize: 14,
            inpaintDirection: 'auto',
            solidColor: '#000000',
            solidOpacity: 1,
            solidRadius: 4,
            text: '',
            textColor: '#fff',
            textBgColor: '#000',
            fontSize: 14,
            fontWeight: 'bold',
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            startTime: 0,
            endTime: d,
            isActive: true,
          },
        ],
        audio: {
          volume: 0.9,
          isMuted: false,
          eqPreset: 'lofi_radio',
        },
      };
    },
  },

  {
    id: 'document_redaction_tape',
    name: 'Confidential Document Redactor',
    tagline: 'Dual Solid Black Redaction Strips for Screen Captures',
    category: 'privacy',
    iconName: 'Scissors',
    badgeColor: 'text-amber-400 border-amber-500/40 bg-amber-950/40',
    description:
      'Censors confidential information (bank details, passwords, API keys, address lines) on tutorial recordings using dual opaque security tape strips.',
    actionsSummary: [
      'Top Security Tape (60% width horizontal bar)',
      'Bottom Security Tape (60% width horizontal bar)',
      'Opaque 100% black redaction finish',
    ],
    apply: ({ duration }) => {
      const d = duration || 10;
      return {
        mode: 'editor',
        targetTab: 'watermarks',
        zones: [
          {
            id: `wm_redact_1_${Date.now()}`,
            name: 'API Key / Password Tape',
            type: 'solid',
            shape: 'rect',
            x: 20,
            y: 35,
            width: 60,
            height: 7,
            blurStrength: 10,
            mosaicSize: 10,
            inpaintDirection: 'auto',
            solidColor: '#000000',
            solidOpacity: 1,
            solidRadius: 2,
            text: '',
            textColor: '#fff',
            textBgColor: '#000',
            fontSize: 14,
            fontWeight: 'bold',
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            startTime: 0,
            endTime: d,
            isActive: true,
          },
          {
            id: `wm_redact_2_${Date.now()}`,
            name: 'Address / PII Tape',
            type: 'solid',
            shape: 'rect',
            x: 20,
            y: 55,
            width: 60,
            height: 7,
            blurStrength: 10,
            mosaicSize: 10,
            inpaintDirection: 'auto',
            solidColor: '#000000',
            solidOpacity: 1,
            solidRadius: 2,
            text: '',
            textColor: '#fff',
            textBgColor: '#000',
            fontSize: 14,
            fontWeight: 'bold',
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            startTime: 0,
            endTime: d,
            isActive: true,
          },
        ],
      };
    },
  },

  // ==========================================
  // 4. RETRO & CREATIVE AESTHETICS (5 Macros)
  // ==========================================
  {
    id: 'cyberpunk_neon',
    name: 'Cyberpunk Neon Night',
    tagline: 'Electric Magenta Grade + CRT Scanlines + Lens Bloom',
    category: 'creative',
    iconName: 'Zap',
    badgeColor: 'text-fuchsia-400 border-fuchsia-500/40 bg-fuchsia-950/40',
    description:
      'Transforms mundane footage into a neon-drenched futuristic anime scene with shifted hue spectrums, glowing bloom highlights, CRT scanline emulation, and chromatic aberration.',
    actionsSummary: [
      'Hue-Shifted Color Grading (Saturation 135%, Contrast 124%)',
      'CRT Retro Scanlines + 24% Chromatic Lens Aberration',
      '28% Electric Neon Glow Bloom',
      'Bass Boost EQ curve',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'effects',
        filters: {
          preset: 'cyberpunk',
          brightness: 108,
          contrast: 124,
          saturation: 135,
          sepia: 0,
          hueRotate: 295,
          blur: 0,
          temperature: -10,
          tint: 20,
          vibrance: 30,
        },
        effects: {
          scanlines: true,
          chromaticAberration: 24,
          bloom: 28,
          vignette: 20,
          filmGrain: 12,
          invert: false,
        },
        audio: {
          volume: 1.2,
          isMuted: false,
          eqPreset: 'bass_boost',
        },
      };
    },
  },

  {
    id: 'vhs_camcorder_90s',
    name: 'Retro 90s VHS Tape',
    tagline: 'Warm Sepia Color + Analog Noise + Authentic REC Timestamp',
    category: 'creative',
    iconName: 'Camera',
    badgeColor: 'text-amber-300 border-amber-400/40 bg-amber-950/40',
    description:
      'Gives modern videos an authentic 1996 home-video camcorder vibe with aged analog color curves, 35% VHS tape grain, subtle soft focus, and flashing red recording indicator.',
    actionsSummary: [
      'Aged Vintage Warmth (Sepia 40%, Contrast 110%, Saturation 88%)',
      '35% Analog Tape Grain & Soft Lens Texture',
      'Bottom-Left 90s Camcorder Timestamp ("REC ● 12:00:00 AM MAY 1996")',
    ],
    apply: ({ duration, currentTime }) => {
      const d = duration || 10;
      return {
        mode: 'editor',
        targetTab: 'effects',
        filters: {
          preset: 'vintage',
          brightness: 102,
          contrast: 110,
          saturation: 88,
          sepia: 40,
          hueRotate: 0,
          blur: 0,
          temperature: 15,
          tint: -5,
          vibrance: -10,
        },
        effects: {
          filmGrain: 35,
          vignette: 18,
          bloom: 10,
          chromaticAberration: 12,
          scanlines: false,
          invert: false,
        },
        texts: [
          {
            id: `txt_vhs_rec_${Date.now()}`,
            text: 'REC ● 12:00:00 AM\nSP MAY 14 1996',
            x: 18,
            y: 88,
            fontSize: 16,
            fontFamily: 'JetBrains Mono, monospace',
            color: '#ffffff',
            fontWeight: 'bold',
            strokeColor: '#000000',
            strokeWidth: 3,
            animation: 'none',
            startTime: currentTime,
            endTime: Math.min(d, currentTime + 6.0),
            isActive: true,
          },
        ],
      };
    },
  },

  {
    id: 'y2k_cyber_glitch',
    name: 'Y2K Cyber Glitch Pop',
    tagline: 'Retro 2000s Palette + Chromatic Shift + CRT Scanlines',
    category: 'creative',
    iconName: 'Tv',
    badgeColor: 'text-purple-400 border-purple-500/40 bg-purple-950/40',
    description:
      'Evokes the early 2000s MTV cyber aesthetic with holographic tinting, intense chromatic fringe, scanlines, and animated Y2K aesthetic text.',
    actionsSummary: [
      'Y2K Color Curve (Hue rotate +15°, Saturation 128%)',
      '22% Chromatic Lens Split + CRT Scanlines',
      'Retro "CYBERSPACE 2000 💿" animated hook banner',
    ],
    apply: ({ duration, currentTime }) => {
      const d = duration || 10;
      return {
        mode: 'editor',
        targetTab: 'effects',
        filters: {
          preset: 'y2k',
          brightness: 106,
          contrast: 120,
          saturation: 128,
          sepia: 0,
          hueRotate: 15,
          blur: 0,
          temperature: -8,
          tint: 18,
          vibrance: 25,
        },
        effects: {
          scanlines: true,
          chromaticAberration: 22,
          bloom: 20,
          vignette: 15,
          filmGrain: 8,
          invert: false,
        },
        texts: [
          {
            id: `txt_y2k_${Date.now()}`,
            text: 'CYBERSPACE 2000 💿',
            x: 50,
            y: 15,
            fontSize: 22,
            fontFamily: 'Orbitron, sans-serif',
            color: '#c084fc',
            fontWeight: '900',
            strokeColor: '#000000',
            strokeWidth: 4,
            glowColor: '#7e22ce',
            glowBlur: 16,
            animation: 'pop_bounce',
            startTime: currentTime,
            endTime: Math.min(d, currentTime + 5),
            isActive: true,
          },
        ],
      };
    },
  },

  {
    id: 'anime_shonen_saturation',
    name: 'Shonen Anime Vivid Punch',
    tagline: 'Ultra High Saturation + Sharp Lines + Dialogue Boost',
    category: 'creative',
    iconName: 'Flame',
    badgeColor: 'text-orange-400 border-orange-500/40 bg-orange-950/40',
    description:
      'Gives animation, gaming, and AMV edits intense dynamic range with saturated primaries, hyper-clarity contrast curves, and voice treble crispness.',
    actionsSummary: [
      'Anime Ultra Saturation (+145%) + High Contrast (+122%)',
      'Radiant bloom on white highlights',
      'Treble audio boost (+4dB high clarity)',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'filters',
        filters: {
          preset: 'anime',
          brightness: 104,
          contrast: 122,
          saturation: 145,
          sepia: 0,
          hueRotate: 0,
          blur: 0,
          temperature: 4,
          tint: 0,
          vibrance: 35,
        },
        effects: {
          bloom: 22,
          chromaticAberration: 6,
          vignette: 10,
          filmGrain: 0,
          scanlines: false,
          invert: false,
        },
        audio: {
          volume: 1.25,
          isMuted: false,
          eqPreset: 'treble_boost',
        },
      };
    },
  },

  {
    id: 'cctv_security_surveillance',
    name: 'CCTV Security Cam Emulation',
    tagline: 'Cold Green Camera Curve + Scanlines + LIVE Timestamp',
    category: 'creative',
    iconName: 'Camera',
    badgeColor: 'text-emerald-400 border-emerald-500/40 bg-emerald-950/40',
    description:
      'Turns videos into authentic convenience store or bank security camera footage with cold desaturated green hues, scanline sweep, and live timestamp feed text.',
    actionsSummary: [
      'Cold Steel Surveillance Curve (Desaturated -40%, Green tint +14)',
      'CRT Scanlines + 24% Sensor Grain',
      'Top-Left Monospace Timestamp ("CAM-04 [REC] 1080P")',
      'Lo-Fi Bandpass Audio profile',
    ],
    apply: ({ duration, currentTime }) => {
      const d = duration || 10;
      return {
        mode: 'editor',
        targetTab: 'effects',
        filters: {
          preset: 'cold_steel',
          brightness: 94,
          contrast: 126,
          saturation: 60,
          sepia: 0,
          hueRotate: 0,
          blur: 0,
          temperature: -15,
          tint: -12,
          vibrance: -25,
        },
        effects: {
          scanlines: true,
          filmGrain: 24,
          vignette: 24,
          chromaticAberration: 10,
          bloom: 6,
          invert: false,
        },
        texts: [
          {
            id: `txt_cctv_${Date.now()}`,
            text: 'CAM-04 [REC] 24FPS\nCH-01 FEED LIVE',
            x: 18,
            y: 8,
            fontSize: 15,
            fontFamily: 'JetBrains Mono, monospace',
            color: '#86efac',
            fontWeight: 'bold',
            strokeColor: '#000000',
            strokeWidth: 3,
            animation: 'none',
            startTime: currentTime,
            endTime: Math.min(d, currentTime + 8.0),
            isActive: true,
          },
        ],
        audio: {
          volume: 0.9,
          isMuted: false,
          eqPreset: 'lofi_radio',
        },
      };
    },
  },

  // ==========================================
  // 5. AUDIO & DIALOGUE MASTERS (3 Macros)
  // ==========================================
  {
    id: 'speech_podcast_boost',
    name: 'Podcast Vocal Master',
    tagline: 'Speech EQ + 180% Volume Boost + Clean 1:1 Social Framing',
    category: 'audio',
    iconName: 'Volume2',
    badgeColor: 'text-violet-400 border-violet-500/40 bg-violet-950/40',
    description:
      'Maximizes dialogue intelligibility for podcasts, interviews, and reels by cutting low-frequency mic rumble, boosting speech presence frequencies (+6dB at 2.5kHz), and setting 180% master volume.',
    actionsSummary: [
      'Speech EQ dialog presence boost (+6dB clarity)',
      'Master Output boosted to 180%',
      '1:1 Square Post Aspect Ratio for Instagram / LinkedIn feeds',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'audio',
        crop: {
          enabled: true,
          aspectRatio: '1:1',
          x: 18,
          y: 0,
          width: 64,
          height: 100,
          zoom: 1,
          panX: 0,
          panY: 0,
        },
        audio: {
          volume: 1.8,
          isMuted: false,
          eqPreset: 'vocal_boost',
        },
      };
    },
  },

  {
    id: 'lofi_chill_beats',
    name: 'Lo-Fi Chill Radio Master',
    tagline: 'Lo-Fi Telephone Bandpass + Vintage Sepia + Soft Tape Grain',
    category: 'audio',
    iconName: 'Radio',
    badgeColor: 'text-amber-300 border-amber-400/40 bg-amber-950/40',
    description:
      'Gives studying and ambient videos that soothing lo-fi hip-hop vibe with restricted radio bandwidth frequencies, warm sepia tone, and vinyl record grain.',
    actionsSummary: [
      'Lo-Fi Radio EQ profile (narrow band acoustic feel)',
      'Vintage Sepia visual tone curve',
      '22% Soft vinyl tape grain texture',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'audio',
        filters: {
          preset: 'vintage',
          brightness: 100,
          contrast: 106,
          saturation: 86,
          sepia: 28,
          hueRotate: 0,
          blur: 0,
          temperature: 16,
          tint: 2,
          vibrance: -8,
        },
        effects: {
          filmGrain: 22,
          vignette: 18,
          bloom: 12,
          chromaticAberration: 6,
          scanlines: false,
          invert: false,
        },
        audio: {
          volume: 1.1,
          isMuted: false,
          eqPreset: 'lofi_radio',
        },
      };
    },
  },

  {
    id: 'asmr_whisper_clarity',
    name: 'ASMR & Whisper Enhancer',
    tagline: '220% Max Volume Gain + Treble Sparkle + Ambient Softness',
    category: 'audio',
    iconName: 'Volume2',
    badgeColor: 'text-teal-400 border-teal-500/40 bg-teal-950/40',
    description:
      'Amplifies subtle whispers, keyboard taps, and ambient audio cues to 220% volume gain with crisp treble equalization and a relaxing vignette focus.',
    actionsSummary: [
      '220% Extreme Audio Volume Boost',
      'Treble Sparkle EQ boost for whisper/texture clarity',
      '20% Soft lens vignette spotlighting subject center',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'audio',
        effects: {
          vignette: 20,
          bloom: 10,
          filmGrain: 0,
          chromaticAberration: 0,
          scanlines: false,
          invert: false,
        },
        audio: {
          volume: 2.2,
          isMuted: false,
          eqPreset: 'treble_boost',
        },
      };
    },
  },

  // ==========================================
  // 6. UTILITY & PLATFORM OPTIMIZERS (4 Macros)
  // ==========================================
  {
    id: 'gaming_stream_highlight',
    name: 'Gaming Highlight Speed-Ramp',
    tagline: '1.25x Fast Pace + Bass Drop Audio + Neon Color Grade',
    category: 'utility',
    iconName: 'Tv',
    badgeColor: 'text-indigo-400 border-indigo-500/40 bg-indigo-950/40',
    description:
      'Elevates gaming montages and clutch clips by bumping speed to 1.25x, pumping sub-bass for impact sounds, and boosting electric saturation.',
    actionsSummary: [
      'Playback rate accelerated to 1.25x for intense action pace',
      'Bass Boost Audio EQ for in-game explosions and impacts',
      'Vivid Gaming Contrast Grade (+14% Vibrance, +18% Saturation)',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'speed',
        settings: {
          playbackRate: 1.25,
        },
        filters: {
          preset: 'vivid',
          brightness: 105,
          contrast: 118,
          saturation: 128,
          sepia: 0,
          hueRotate: 0,
          blur: 0,
          temperature: 0,
          tint: 0,
          vibrance: 22,
        },
        audio: {
          volume: 1.35,
          isMuted: false,
          eqPreset: 'bass_boost',
        },
      };
    },
  },

  {
    id: 'screen_recording_crop',
    name: 'Screen Recording Bar Cleaner',
    tagline: 'Auto-Crop OS Menu Bar & Dock + 1.1x Tutorial Speed',
    category: 'utility',
    iconName: 'Maximize',
    badgeColor: 'text-cyan-400 border-cyan-500/40 bg-cyan-950/40',
    description:
      'Cleans up messy desktop screen recordings by auto-cropping top browser/menu bars (top 5%) and bottom taskbars (bottom 6%), with 1.1x speed boost and voice EQ.',
    actionsSummary: [
      'Crops top 5% (macOS Menu / Windows Titlebar)',
      'Crops bottom 6% (Dock / Taskbar)',
      'Accelerates to 1.10x tutorial playback speed',
      'Vocal Boost EQ for crystal-clear microphone audio',
    ],
    apply: () => {
      return {
        mode: 'editor',
        targetTab: 'crop',
        crop: {
          enabled: true,
          aspectRatio: 'free',
          x: 0,
          y: 5,
          width: 100,
          height: 89,
          zoom: 1,
          panX: 0,
          panY: 0,
        },
        settings: {
          playbackRate: 1.1,
        },
        audio: {
          volume: 1.2,
          isMuted: false,
          eqPreset: 'vocal_boost',
        },
      };
    },
  },

  {
    id: 'discord_compress_8mb',
    name: 'Discord 8MB Quick-Crunch',
    tagline: 'Switch to Smart Compressor with 8MB Discord Free Target',
    category: 'utility',
    iconName: 'Minimize2',
    badgeColor: 'text-indigo-400 border-indigo-500/40 bg-indigo-950/40',
    description:
      'Instantly opens the Smart Compressor pre-configured to squeeze your video under Discord’s free 8MB file attachment limit at optimized 720p resolution with calculated target bitrates.',
    actionsSummary: [
      'Switches suite mode to Compress & Resize',
      'Pre-sets Target Limit to < 8.0 MB',
      'Pre-selects 720p HD downscale with audio optimization',
    ],
    apply: () => {
      return {
        mode: 'compress',
      };
    },
  },

  {
    id: 'whatsapp_status_30s',
    name: 'WhatsApp 30s Chapterizer',
    tagline: 'Switch to Video Breaker with 30-Second Social Segment Slices',
    category: 'utility',
    iconName: 'Split',
    badgeColor: 'text-emerald-400 border-emerald-500/40 bg-emerald-950/40',
    description:
      'Instantly opens the Video Breaker pre-configured to split your long video into perfect 30-second chapters tailored for WhatsApp Status, Instagram Stories, and Facebook posts.',
    actionsSummary: [
      'Switches suite mode to Split & Break',
      'Configures 30s Social Segment slicing mode',
      'Prepares batch zip/multi-download sequence',
    ],
    apply: () => {
      return {
        mode: 'split',
      };
    },
  },
];
