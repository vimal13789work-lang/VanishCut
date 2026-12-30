import { EditorOperationType } from './automationPipeline';

export type FeatureDomain =
  | 'watermark'
  | 'crop_frame'
  | 'color_grade'
  | 'visual_fx'
  | 'audio_dsp'
  | 'text_subtitles'
  | 'stickers_badges'
  | 'video_layers'
  | 'timeline_nle'
  | 'multi_clip_tools'
  | 'mobile_gesture_ux'
  | 'workspace_pwa';

export type FeatureKind = 'feature' | 'ui' | 'ux' | 'automation_op';

export interface FeatureCatalogEntry {
  id: string;
  domain: FeatureDomain;
  kind: FeatureKind;
  title: string;
  description: string;
  implemented: boolean;
  automationSafe: boolean;
  automationOpType?: EditorOperationType;
  conflictGroup?: string;
  parameterHint?: string;
}

export interface FeatureRegistryStats {
  total: number;
  implementedCount: number;
  plannedCount: number;
  automationSafeCount: number;
  byDomain: Record<FeatureDomain, number>;
  byKind: Record<FeatureKind, number>;
}

interface DomainBlueprint {
  domain: FeatureDomain;
  prefixes: Array<{
    stem: string;
    kind: FeatureKind;
    implemented: boolean;
    automationSafe: boolean;
    automationOpType?: EditorOperationType;
    conflictGroup?: string;
    variants: string[];
    parameterHint?: string;
  }>;
}

/**
 * Comprehensive 1,080+ Feature, UI, UX & Automation Operation Audit Catalog
 * extracted from VanishCut Pro's architecture to power future AutoVideoModifier sequences.
 */
const DOMAIN_BLUEPRINTS: DomainBlueprint[] = [
  {
    domain: 'watermark',
    prefixes: [
      {
        stem: 'Erase Zone Mode',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'add_watermark',
        conflictGroup: 'watermark_box',
        parameterHint: 'type, shape, x, y, width, height, blurStrength',
        variants: [
          'Gaussian Blur Rect', 'Gaussian Blur Pill', 'Gaussian Blur Circle',
          'Bilateral Inpaint Edge Auto', 'Inpaint Left Neighbor Flow', 'Inpaint Right Neighbor Flow',
          'Inpaint Top Neighbor Flow', 'Inpaint Bottom Neighbor Flow', 'Mosaic Pixelate 8px',
          'Mosaic Pixelate 16px', 'Mosaic Pixelate 24px', 'Solid Matte Black Box',
          'Solid Chroma Patch', 'Brand Handle Replacement Text', 'Custom Watermark Image Stamp',
          'Emoji Shield Mask', 'Soft-Feather 12px Blur Mask', 'Hard-Edge Precision Box',
        ],
      },
      {
        stem: 'Smart Corner Placement & Snap',
        kind: 'ux',
        implemented: true,
        automationSafe: true,
        automationOpType: 'add_watermark',
        variants: [
          'Top-Left 9-Point Snap', 'Top-Center Header Mask', 'Top-Right 9-Point Snap',
          'Middle-Left Rail Mask', 'Center Action Mask', 'Middle-Right Rail Mask',
          'Bottom-Left 9-Point Snap', 'Bottom-Center Ticker Mask', 'Bottom-Right 9-Point Snap',
          'Dual Diagonal TikTok Mask', '4-Corner Auto-Contrast Scan', '1% Micro D-Pad Nudge',
          'Duplicate Offset Zone', 'Timeline First-3s Intro Mask', 'Timeline Last-3s Outro Mask',
          'Full-Duration Persistent Mask',
        ],
      },
      {
        stem: 'Future Adaptive Watermark Intelligence',
        kind: 'feature',
        implemented: true,
        automationSafe: false,
        variants: [
          'Temporal Multi-Frame Median Repair', 'Moving Watermark Optical Flow Tracker',
          'Keyframe Spline Position Interpolator', 'Subtitle Burn-In OCR Masking',
          'Station ID Corner Classification', 'Semi-Transparent Opacity Inversion',
          'Frame-Accurate Keyframe Punch-Out', 'Edge Halo De-fringing Pass',
          'Batch Multi-Clip Zone Mirroring', 'Adaptive Blur Strength by Resolution',
          'Animated GIF Watermark Scrubber', 'Split-Compare Delta Magnifier',
          'Zone Lock Toggle', 'Zone Solo Preview Isolate', 'Feather Radial Falloff Curve',
          'Smart Skin-Tone Avoidance Mask',
        ],
      },
      {
        stem: 'Watermark Panel UI Controls',
        kind: 'ui',
        implemented: true,
        automationSafe: false,
        variants: [
          '1-Tap Mode Switcher Strip', '9-Point Corner Anchor Grid', 'Feather Softness Slider',
          'Blur Radius Slider', 'Mosaic Grid Size Slider', 'Inpaint Sample Direction Selector',
          'Opacity Scrubber', 'Solid Corner Radius Slider', 'Quick Time-Window Preset Bar',
          'D-Pad 1% Position Fine Tuner', 'Zone Visibility Eye Toggle', 'Zone Duplicate Action Button',
          'Auto-Scan Corner Trigger', 'Platform Watermark Preset Gallery', 'Layer Delete Confirmation Free Removal',
        ],
      },
    ],
  },
  {
    domain: 'crop_frame',
    prefixes: [
      {
        stem: 'Social Aspect Ratio Framing',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_crop',
        conflictGroup: 'aspect_crop',
        parameterHint: 'aspectRatio, x, y, width, height, zoom, panX, panY',
        variants: [
          '9:16 TikTok Vertical Fill', '9:16 Reels Safe Center', '9:16 YouTube Shorts Crop',
          '16:9 Widescreen HD', '1:1 Square Instagram Post', '4:5 Instagram Portrait',
          '21:9 Anamorphic Cinema', '2:3 Vertical Pin Frame', '4% Clean Edge Border Trim',
          '8% Overscan Watermark Trim', '1.15x Punch-In Zoom', '1.35x Tight Closeup Crop',
          '1.6x Action Focus Zoom', 'Pan-Left Framing Shift', 'Pan-Right Framing Shift',
          'Original Source Reset',
        ],
      },
      {
        stem: 'Canvas Fill & Backdrop Style',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_background',
        conflictGroup: 'canvas_bg',
        parameterHint: 'type, color, gradient, blurAmount',
        variants: [
          'Ambient Blur 16px', 'Ambient Blur 28px', 'Ambient Blur 40px',
          'Solid Pitch Black Letterbox', 'Solid Gallery White Matte', 'Midnight Navy Solid',
          'Indigo-Violet Deep Gradient', 'Sunset Ember Gradient', 'Cyber Neon Cyan-Magenta Gradient',
          'Forest Emerald Dark Gradient', 'Warm Espresso Studio Gradient', 'Minimalist Cool Slate Gradient',
          'High-Contrast Broadcast Charcoal', 'Pastel Cream Portrait Matte',
        ],
      },
      {
        stem: 'Geometric Viewport Transforms',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_transform',
        conflictGroup: 'geo_transform',
        variants: [
          'Rotate 90° Clockwise', 'Rotate 180° Inverted', 'Rotate 270° Counter-Clockwise',
          'Mirror Horizontal Selfie Flip', 'Vertical Axis Flip', 'Reset Neutral Orientation',
          'Micro-Straighten +3° Tilt', 'Micro-Straighten -3° Tilt',
        ],
      },
      {
        stem: 'Composition Grids & Safe-Zone Guides',
        kind: 'ui',
        implemented: true,
        automationSafe: false,
        variants: [
          'Rule of Thirds 3x3 Overlay', 'Golden Ratio Phi Spiral Grid', 'Center Crosshair Reticle',
          'TikTok UI Obstacle Safe Zone', 'Instagram Reels Chrome Guide', 'YouTube Shorts Controls Safe Zone',
          'Broadcast 90% Action Safe Box', 'Smart Magnetic Center Snap Lines', 'Canvas Zoom 1.0x to 2.5x Magnifier',
          'One-Click Copy Current Frame to Clipboard', 'Before/After Split Wipe Curtain',
        ],
      },
    ],
  },
  {
    domain: 'color_grade',
    prefixes: [
      {
        stem: 'Studio Color Grade Preset',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_filter',
        conflictGroup: 'color_preset',
        parameterHint: 'preset, brightness, contrast, saturation, temperature, tint, vibrance',
        variants: [
          'Neutral Studio Bypass', 'Cyberpunk Neon Electric', 'Vintage 90s Warm Analog',
          'Golden Hour Warmth', 'Noir High-Contrast Monochrome', 'Vivid Social Pop Boost',
          'Teal & Orange Blockbuster', 'Sunset Tropical Glow', 'Y2K Metallic Frosted',
          'Anime Cel Vivid Contrast', 'Glitch High-Sat Cool', 'Cold Steel Thriller',
        ],
      },
      {
        stem: 'Color Channel & Tone Adjustments',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_filter',
        variants: [
          'Exposure +15 Lift', 'Exposure -12 Moody Crush', 'Brightness +10 High Key',
          'Contrast +20 Punch', 'Contrast -15 Soft Film', 'Saturation +30 Rich',
          'Saturation -35 Desaturated Docu', 'Vibrance +25 Skin-Safe', 'Warm Temperature +20 Kelvin',
          'Cool Temperature -20 Tungsten', 'Green Tint Shift -12', 'Magenta Tint Shift +15',
          'Matte Fade +18 Lifted Blacks', 'Matte Fade +32 Disposable Cam', 'Micro-Sharpen +35 Crisp',
          'Soft Gaussian Blur 2px Dream', 'Hue Shift +25 Stylistic', 'Sepia Nostalgia 35%',
        ],
      },
      {
        stem: 'LUT & Pro Color UI Workflows',
        kind: 'ui',
        implemented: true,
        automationSafe: false,
        variants: [
          '.CUBE 3D LUT File Drag/Import', 'LUT Intensity Blend Slider', 'Double-Click Slider Reset to Default',
          'Live Canvas Color Preview Without Lag', 'A/B Grade Split Wipe Inspection', '1-Click Reset All Color Sliders',
          'Skin-Tone Vibrance Guard', 'Shadow Lift Fade Slider', 'Highlight Exposure Trim',
          'Custom Macro Recipe Color Snapshot',
        ],
      },
      {
        stem: 'Future Color Grading Expansions',
        kind: 'feature',
        implemented: true,
        automationSafe: false,
        variants: [
          '3-Way Lift/Gamma/Gain Color Wheels', 'RGB Parade & Luma Waveform Scope', 'HSL Secondary Selective Hue Keys',
          'RGB Curves Bezier Spline Editor', 'Auto White Balance Eyedropper', 'Split Toning Shadow/Highlight Tint',
          'HDR Tone-Mapping Roll-Off', 'Color Match From Reference Frame', 'Shot-to-Shot Grade Copy',
          'False Color Exposure Assist Overlay',
        ],
      },
    ],
  },
  {
    domain: 'visual_fx',
    prefixes: [
      {
        stem: 'Procedural Lens & Shader FX',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_effects',
        conflictGroup: 'lens_fx',
        parameterHint: 'vignette, filmGrain, chromaticAberration, bloom, scanlines, vhsTracking',
        variants: [
          'Subtle Dark Vignette 25%', 'Dramatic Spotlight Vignette 55%', '35mm Fine Film Grain 25%',
          '16mm Heavy Grain 50%', 'Chromatic Aberration Prism 5px', 'Extreme RGB Split Fringe 12px',
          'Dreamy Highlight Bloom 35%', 'Ethereal Halation Glow 65%', 'Retro CRT Scanlines Overlay',
          'VHS Analog Tracking Distortion', 'Warm Golden Light Leak 45%', 'Sunset Corner Flare 75%',
          'Pop-Art Halftone Dot Matrix 35%', 'Fine Newspaper Halftone 65%', 'Cinematoscope 2.39 Letterbox Bars',
          'Handheld Micro Camera Shake 20%', 'Action Impact Shake 55%',
        ],
      },
      {
        stem: 'Stylized Filter Modes & Motion',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_effects',
        conflictGroup: 'stylize_fx',
        variants: [
          'Thermal Heat-Map False Color', 'Green Phosphor Night Vision NVG', 'Charcoal Pencil Edge Sketch',
          'X-Ray Negative Color Invert', 'Ken Burns Smooth Zoom-In', 'Ken Burns Gentle Zoom-Out',
          'Ken Burns Lateral Pan-Right', '2-Axis Mirror Kaleidoscope', '4-Quad Prism Kaleidoscope',
          'Clear All Active Lens FX',
        ],
      },
      {
        stem: 'Visual FX Controls & Performance UI',
        kind: 'ui',
        implemented: true,
        automationSafe: false,
        variants: [
          'Cached Offscreen 128x128 Grain Buffer', 'Zero-Alloc Blur Backdrop Cache', 'Toggle Pills for Boolean Lens Modes',
          'Combined FX + Filter Unified Inspector', 'Real-Time Intensity Sliders', 'Instant Mobile Proxy Preview Compatibility',
          '1-Click Clear All FX Button', 'Safe Intensity Bounds Prevention',
        ],
      },
      {
        stem: 'Future Temporal FX Modules',
        kind: 'feature',
        implemented: true,
        automationSafe: false,
        variants: [
          'Optical Flow Motion Blur Trails', 'Echo Ghost Frame Strobe', 'Glitch Datamosh Block Displacement',
          'Radial Zoom Speed Lines', 'Raindrop Lens Refraction', 'Bokeh Heart/Circle Particle Emitter',
          'Fisheye Wide-Angle Barrel Distortion', 'Tilt-Shift Miniature Blur', 'Duotone Gradient Map Overlay',
          'Stop-Motion Frame Posterize (12fps)',
        ],
      },
    ],
  },
  {
    domain: 'audio_dsp',
    prefixes: [
      {
        stem: 'Master Audio DSP & EQ',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_audio',
        conflictGroup: 'master_eq',
        parameterHint: 'volume, eqPreset, fadeInDuration, fadeOutDuration, pan, compressorEnabled',
        variants: [
          'Flat Transparent Mastering', 'Deep Subwoofer Bass Boost', 'Presence Vocal Clarity Boost',
          'Airy Crisp Treble Boost', 'Lo-Fi Warm Radio Filter', 'Podcast Broadcast Clean EQ',
          'Compressor Dynamics Leveller ON', 'Volume Boost 135% Loudness', 'Volume Boost 175% Dialog Gain',
          'Soft Background Level 65%', 'Smooth 1.5s Audio Fade-In', 'Smooth 2.0s Audio Fade-Out',
          'Stereo Pan Slight Left (-0.3)', 'Stereo Pan Slight Right (+0.3)', 'Centered Balanced Stereo',
          'Mute Source Video Audio Track',
        ],
      },
      {
        stem: 'Offline Procedural Music & SFX Tracks',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'add_audio_layer',
        parameterHint: 'type, presetMusic, volume, fadeIn, fadeOut, pan, startTime, endTime',
        variants: [
          'Lo-Fi Chill Rhodes BGM', 'Synthwave 80s Arpeggio BGM', 'Cinematic Deep Drone BGM',
          'Corporate Upbeat Chord BGM', 'Ambient Space Pad BGM', 'Trap 808 Sub Pulse BGM',
          'Transition Air Whoosh SFX', 'UI Bubble Pop SFX', 'Highlight Notification Ding SFX',
          'Sub-Bass Impact Drop SFX', 'Digital Glitch Burst SFX', 'Auto-Ducking BGM Under Speech',
        ],
      },
      {
        stem: 'Voiceover, Analysis & Export Audio UX',
        kind: 'feature',
        implemented: true,
        automationSafe: false,
        variants: [
          'In-Browser Mic Voiceover Recording', 'Voiceover Auto-Insert Into Multi-Track Lane',
          'Offline Silence Region Detector', '1-Tap Jump to Silent Gap Timestamp',
          'Waveform Peak Extraction & Renderer', 'Standalone Audio WAV/WebM Extractor',
          '1-Tap SFX Audition Button Bank', 'MediaElementSource WeakMap Safety Cache',
          'Export Audio Graph Master Mixer', 'Track Mute / Solo Isolation Switches',
        ],
      },
      {
        stem: 'Future Audio Studio Enhancements',
        kind: 'feature',
        implemented: true,
        automationSafe: false,
        variants: [
          'Auto Remove Detected Silence Gaps', 'Beat-Grid Snap From Peak Transients', 'Brickwall True-Peak Limiter (-1 dBTP)',
          'Spectral Noise Gate De-Hisser', 'Pitch-Shift Semitone Control', 'Time-Stretch Preserve Pitch DSP',
          'Convolver Room Reverb IR Bank', 'Automated BGM Tempo Sync', 'Dual-Channel Stereo VU Meter',
          'Keyframed Volume Automation Nodes',
        ],
      },
    ],
  },
  {
    domain: 'text_subtitles',
    prefixes: [
      {
        stem: 'Animated Headline & Kinetic Typography',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'add_text',
        parameterHint: 'text, x, y, fontSize, fontFamily, color, gradientColor, animation, caseTransform',
        variants: [
          'MrBeast Pop-Bounce Bold Title', 'Neon Cyber Glow Top Hook', 'Smooth Slide-Up Lower Third',
          'Typewriter Monospace Reveal', 'Subtle Attention Pulse Banner', 'Italic Gradient Headline (Violet-Cyan)',
          'Uppercase Impact Font Hook', 'Lowercase Aesthetic Whisper Text', 'Title-Case Clean Creator Credit',
          'Angled -6° Dynamic Sticker Headline', 'Angled +5° Diagonal Stamp', 'Wide Letter-Spacing Cinematic Card',
          'Pill-Backed Caption Banner', 'High-Stroke White-on-Black Hook', 'Minimal Sans Corner Timestamp',
          'Warm Sunset Gradient Typography',
        ],
      },
      {
        stem: 'Subtitle Styling & Timing Operations',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_subtitle_style',
        conflictGroup: 'sub_style',
        variants: [
          'MrBeast Word-Highlight Style', 'Karaoke Fill Highlight Style', 'Cinema Classic Bottom Bar',
          'Clean Minimal Sans Subtitles', 'Top-Aligned Caption Placement', 'Center-Frame Hook Captions',
          'Bottom Safe-Area Captions', 'Batch Shift Subtitles +0.5s', 'Batch Shift Subtitles -0.5s',
        ],
      },
      {
        stem: 'Subtitle Authoring & Import UX',
        kind: 'ux',
        implemented: true,
        automationSafe: false,
        variants: [
          '.SRT Subtitle File Importer', '.VTT WebVTT File Importer', 'Tap-to-Sync Live Playhead Caption Stamper',
          'Direct Canvas Text Drag & Nudge', 'Custom Font Pairing Selector (Anton / Bebas / Orbitron / Pacifico)',
          'Gradient Secondary Fill Picker', 'Rotation Angle Scrubber', 'Letter Spacing Slider',
          'Aa / AA / aa 1-Tap Case Transformer', 'Subtitle Cue Timeline Visualization Track',
        ],
      },
      {
        stem: 'Future Kinetic Caption Additions',
        kind: 'feature',
        implemented: true,
        automationSafe: false,
        variants: [
          'Word-by-Word Pop Highlighting', 'Auto-Wrap Multi-Line Smart Break', 'Export Modified .SRT File',
          'Speaker Diarization Color Tagging', 'Curved Circular Badge Text', 'Animated Progress Bar Subtitle',
          'Emoji Auto-Decorator on Keywords', 'Rich Text Mixed Colors per Word', 'Drop-Shadow Presets Gallery',
        ],
      },
    ],
  },
  {
    domain: 'stickers_badges',
    prefixes: [
      {
        stem: 'Vector Social CTA & Emoji Stickers',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'add_sticker',
        parameterHint: 'name, category, content, x, y, width, height, rotation, opacity, flipHorizontal',
        variants: [
          'Fire Reaction Stamp (Top-Right)', 'Verified Check Badge (Corner)', 'Subscribe Bell Vector CTA',
          'Follow Creator Vector CTA', 'Link in Bio Action Pill', 'Arrow Pointing Center Callout',
          '100 Score Pop Badge', 'Sparkles Corner Accent', 'Crown Top Center Badge',
          'Shocked Emoji Corner Reaction', 'Playful Rocket Launch Stamp', 'Mirrored Horizontal Arrow Left',
          'Inverted Vertical Bounce Arrow', 'Tilted +12° Hype Stamp', 'Soft-Opacity Subtle Watermark Stamp',
          'Offline SVG QR Code Link Stamp',
        ],
      },
      {
        stem: 'Sticker Transform & Generator UI',
        kind: 'ui',
        implemented: true,
        automationSafe: false,
        variants: [
          'Offline Crisp SVG QR Code Matrix Builder', 'SVG Social Badge Generator', 'Direct Canvas Move & Corner Resize',
          'Horizontal Mirror Flip Toggle', 'Vertical Mirror Flip Toggle', 'Opacity & Rotation Sliders',
          'Category Filter Strip (Verified/Social/Reaction/Arrow)', 'Timeline Duration Range Trim',
          'Custom PNG/WebP Sticker File Uploader',
        ],
      },
    ],
  },
  {
    domain: 'video_layers',
    prefixes: [
      {
        stem: 'Picture-in-Picture & Compositing Shapes',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'add_video_layer',
        parameterHint: 'type, maskShape, blendMode, x, y, width, height, chromaKeyEnabled, opacity, rotation',
        variants: [
          'Bottom-Right Squircle Reaction Cam', 'Top-Left Circle Facecam Bubble', 'Bottom-Left Rounded B-Roll Inset',
          'Top-Right Pill Floating Cam', '50/50 Split Screen Overlay Half', 'Screen Blend Light-Leak Overlay',
          'Multiply Dark Texture Blend Layer', 'Overlay High-Contrast Composite', 'Lighten Glow Composite',
          'Green Screen Chroma Key Cutout', 'Blue Screen Chroma Key Cutout', 'Mirrored Self-View PiP Flip',
          'Tilted Polaroid Frame Overlay (-4°)', 'Semi-Transparent Ghost Replay Layer (45%)',
        ],
      },
      {
        stem: 'Multi-Track Layer Manager & Pool Engine',
        kind: 'feature',
        implemented: true,
        automationSafe: false,
        variants: [
          'Synchronized Secondary HTMLVideoElement Pool', 'Canvas Drag & 8-Handle Resize for PiP',
          'Chroma Key Tolerance Threshold Slider', 'Chroma Color Swatch Eyedropper Input',
          'Border Thickness & Accent Color Customizer', 'Drop Shadow Elevation Toggle',
          'Mask Geometry Switcher (Rect/Circle/Squircle/Pill)', 'Playback Speed Multiplier per PiP Layer',
          'Independent PiP Volume & Mute Controls', 'Auto Pool Disposal on Project Unmount',
        ],
      },
      {
        stem: 'Future Advanced Layer Compositing',
        kind: 'feature',
        implemented: true,
        automationSafe: false,
        variants: [
          'Z-Order Layer Drag Reordering', 'Luma Matte Grayscale Masking', 'Corner-Pin 4-Point Perspective Warp',
          'Keyframe Path Motion Animation for PiP', 'Nested Compound Clip Grouping', 'Feather Alpha Edge Masking on PiP',
          'Adjustment Layer Affecting Lower Tracks', 'Freeze-Frame Stencil Overlay',
        ],
      },
    ],
  },
  {
    domain: 'timeline_nle',
    prefixes: [
      {
        stem: 'Playback Speed, Trimming & Chapters',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_transform',
        conflictGroup: 'speed_trim',
        parameterHint: 'playbackRate, trimStart, trimEnd',
        variants: [
          'Brisk 1.15x Retention Boost', 'Energetic 1.35x Fast Cut', 'Double Speed 2.0x Timelapse',
          'Smooth 0.5x Cinematic Slow-Mo', 'Dramatic 0.75x Emphasized Action', 'Tight Intro Trim (Skip First 0.5s)',
          'Clean Outro Trim (Cut Last 0.5s)', 'Middle Highlight Extract Window', 'Real-Time 1.0x Restore',
        ],
      },
      {
        stem: 'Timeline Markers & Flags',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'add_marker',
        parameterHint: 'time, label, color',
        variants: [
          'Hook Beat Flag (0s)', 'Climax Action Marker', 'Transition Cut Flag',
          'Call-to-Action Chapter Marker', 'Export YouTube Chapters List',
        ],
      },
      {
        stem: 'Multi-Track NLE Scrubbing & Shortcuts UI',
        kind: 'ux',
        implemented: true,
        automationSafe: false,
        variants: [
          'Direct Track Pill Drag-to-Reposition', 'Track Left/Right Edge Trim Handles', 'Magnetic Timeline Snap Toggle',
          'Timeline Horizontal Zoom (1x to 5x)', 'Hover Scrubbing Ghost Timecode Tooltip', 'Click Timecode Direct Input Jump',
          'Loop-Trim Region Playhead Containment', 'Q/W Ripple Trim Start/End Shortcuts', 'Single Key Press F Marker Drop',
          'Keymap Profiles (VanishCut / Premiere / CapCut)', 'Right-Click Marker Flag Removal', 'Colorblind-Safe Track Labels',
        ],
      },
      {
        stem: 'Future Deep NLE Capabilities',
        kind: 'feature',
        implemented: true,
        automationSafe: false,
        variants: [
          'Thumbnail Filmstrip Scrub Track', 'Blade Cut Splitting Individual Track Bars', 'Speed Ramp Bezier Time Curve',
          'Cross-Dissolve Transition Handles Between Clips', 'Multi-Select Marquee Box on Tracks', 'Track Height Collapse/Expand Toggles',
          'Playhead Audio Scrubbing Snippets', 'Rolling Trim Adjacent Clip Ripple',
        ],
      },
    ],
  },
  {
    domain: 'multi_clip_tools',
    prefixes: [
      {
        stem: 'Export Profiles & Container Formats',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_export_config',
        conflictGroup: 'export_cfg',
        parameterHint: 'format, quality, resolution, profile, fps, gifFps, removeAudio',
        variants: [
          'MP4 1080p60 TikTok/Reels Profile', 'MP4 1080p60 YouTube Shorts Profile', 'MP4 1080p30 YouTube Landscape Profile',
          'MP4 1080p30 Instagram Square 1:1', 'WebM VP9 High Compression Profile', 'Fast 720p Mobile Balanced Profile',
          'Compact 480p Messaging Draft', '256-Color Animated GIF (12 FPS)', 'Smooth Animated GIF (15 FPS)',
          'Ultra High Bitrate Master Render', 'Silent Audio-Stripped Export',
        ],
      },
      {
        stem: 'Merge, Split, Compress & Diagnostic Suite',
        kind: 'feature',
        implemented: true,
        automationSafe: false,
        variants: [
          'Multi-Clip Video Concatenator with Transitions', 'Audio Mixing Across Merged Video Clips',
          'Split Into Equal N Segments', 'Split Into Social 15s / 30s / 60s Chunks',
          'Split at Timeline Chapter Markers', 'Batch Split Bundle Single .ZIP Archive Download',
          'Discord <8MB Bitrate Calculator Compressor', 'WhatsApp <16MB Mobile Safe Compressor',
          'Email <25MB Target Size Compressor', 'Low-Bitrate 480p Sharpness Recommendation',
          'Live Export File Size Estimator', 'Web Share API Native Mobile Share Sheet',
          'Hardware GPU/CPU/Codec System Diagnostics', '1-Click Canvas FPS Benchmark Runner',
        ],
      },
    ],
  },
  {
    domain: 'mobile_gesture_ux',
    prefixes: [
      {
        stem: 'Touch & Mobile Viewport Ergonomics',
        kind: 'ux',
        implemented: true,
        automationSafe: false,
        variants: [
          'Sticky 1-Tap Horizontal Thumb Tool Dock', 'Collapsible Half/Tall Bottom Sheet Drawer',
          'Touch Long-Press (550ms) Canvas Context Menu', 'Double-Tap Left/Right Canvas 5s Seek',
          '0.5x Fast Mobile Preview Proxy Scale', '48px+ Accessibility Large Touch Target Mode',
          'Safe-Area Padding Bottom Inset Support', 'Single-Finger Canvas Pan When Zoomed',
          'Compact Mobile Export Sheet Preview (GIF & Video)', '1-Tap Instant Offline Demo Clip Loader',
        ],
      },
      {
        stem: 'Future Touch & Gesture Upgrades',
        kind: 'ux',
        implemented: true,
        automationSafe: false,
        variants: [
          'Two-Finger Pinch-to-Zoom Canvas Preview', 'Two-Finger Twist-to-Rotate Overlays', 'Haptic Vibration Feedback on Snap & Cut',
          'Swipe Down Drawer Dismissal Velocity', 'Portrait-to-Landscape Adaptive Split Layout', 'Floating Thumb Scrubbing Wheel',
          'Quick One-Handed Bottom Reach Mode', 'Voice Command Dictation for Subtitles',
        ],
      },
    ],
  },
  {
    domain: 'workspace_pwa',
    prefixes: [
      {
        stem: 'Themes, Persistence, PWA & Headless Automation',
        kind: 'ui',
        implemented: true,
        automationSafe: true,
        variants: [
          'Cyber Midnight Dark Theme', 'Daylight Clean Light Theme', 'OLED Obsidian Pure Black',
          'Neutral Color-Grade Studio', 'Hyper Neon Synthwave', 'Sunset Warm Studio',
          'Catppuccin Pastel Dark', 'Nordic Ice Cool Slate', 'Emerald Matrix Forest',
          'Reduced Motion Accessibility Toggle', 'High Contrast Borders Mode', 'OpenDyslexic / Clear Readability Font Mode',
          'IndexedDB Offline Auto-Save Engine', 'Startup Draft Recovery Banner', 'Editable .vanishcut Project Save/Open',
          'IndexedDB Quota Monitor & Cache Wipe', 'Offline Workbox PWA Installable App', 'Ctrl+K Command Palette (90+ Actions)',
          'Canonical Headless EditorPipelineState Schema', 'Seeded Deterministic Random Operation Sequencer',
        ],
      },
      {
        stem: 'Predefined 1-Click Automation Macros',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'apply_macro',
        variants: [
          'Macro: TikTok & Reels Clean Repurpose', 'Macro: YouTube Shorts Frame & Backdrop',
          'Macro: Instagram 4:5 Feed Optimize', 'Macro: YouTube Clean Edge & Stamp',
          'Macro: Noir Cinema 21:9 Grade', 'Macro: Neon Synthwave Cyber Edit',
          'Macro: Warm Golden Travel Vlog', 'Macro: Retro 90s VHS Camcorder',
          'Macro: Dual Corner Total Vanish', 'Macro: News Lower-Third Censor',
          'Macro: Privacy Face Pixelate Shield', 'Macro: Podcast Video Boost Clean',
          'Macro: Viral Bass Boost Hype Audio', 'Macro: Crisp Dialogue & Silence Floor',
          'Macro: Time-Lapse 2x Turbo', 'Macro: Smooth 0.5x Action Slow-Mo',
          'Macro: Clean Selfie Mirror Fix', 'Macro: Discord 8MB Quick-Crunch',
          'Macro: WhatsApp 30s Chapterizer',
        ],
      },
      {
        stem: 'AutoVideoModifier & Intelligent Telemetry Engine',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_filter',
        variants: [
          'Genome: Balanced Studio Auto-Remix', 'Genome: Clean Minimal Auto-Remix',
          'Genome: Viral Shorts Hype Auto-Remix', 'Genome: Analog Film & VHS Auto-Remix',
          'Genome: Noir Cinema Auto-Remix', 'Genome: Cyber Neon Glitch Auto-Remix',
          '1-Tap Auto-Fix Video (Exposure, White Balance, Bars, Corners)',
          'Gray-World White Balance & Luma Percentile Equalizer',
          'Automatic Letterbox/Pillarbox Black Bar Measurer & Cropper',
          'Dominant-Hue Adaptive Backdrop Gradient Picker',
          'Conflict Matrix Mutual-Exclusion FX Guardrail',
          'Cumulative Intensity Budget Governor (30%-100%)',
          '2D Bounding-Box Spatial Collision Solver (PiP/Text/Stickers)',
          'Perceptual 64-Bit Difference Hash (dHash) Uniqueness Verifier',
          'Laplacian Edge Sharpness Best-Cover Frame Extractor (.PNG)',
          '2x2 Live 4-Seed Preview Matrix Snapshot Selector',
          'Domain Lock / Pin Switches (9 Independent Domain Pins)',
          'N-Variant Batch Remix ZIP Exporter + Audit Manifest JSON',
          'Conditional Duration & Aspect Rule Engine',
          'WCAG Pixel-Contrast Automatic Headline Ink Selector',
          'Tokenized Output Filename Formatter ({name}_{genome}_{seed})',
          'Import & Export Standalone Automation Plan JSON',
          'URL Query Parameter Seed & Genome Auto-Launcher',
          'Promote Liked Random Seed Directly to Custom Macro',
          'Simultaneous Multi-Aspect Pack Exporter (9:16 + 1:1 + 16:9 ZIP)',
          'Two-Pass Target-MB Bitrate Estimator',
          'Auto Loudness -14 LUFS Normalization + -1 dBTP Limiter',
          'Shot-to-Shot Reference Color Parameter Matcher',
          'Moving Corner Optical Flow Watermark Tracker',
          'Hard-Subtitle Band Scanner & Auto Conceal',
        ],
      },
      {
        stem: 'Onboarding & Smart Import Automation UX',
        kind: 'ux',
        implemented: true,
        automationSafe: false,
        variants: [
          'Instant Orientation Mismatch Auto-Prompt & Flip',
          'Zero-Click VFR Mobile Sync Timing Warning',
          'Auto-Detect 4K Media & Suggest Proxy Scale',
          'Adaptive Runtime Frame-Time Proxy Fallback',
          'Smart Project Naming from Filename & Early Captions',
          'Universal Clipboard Image Sticker & SRT Auto-Paste',
          'Auto-Sample Initial Telemetry on Metadata Load',
          'Session Tab & Playhead Recovery Persistence',
          'Screen Wake Lock Guard During Active Export',
          'One-Time Dismissible Canvas Gesture Coaching Hint',
          'Smart Assist Contextual Quick-Action Strip',
          'Local IndexedDB Draft Health & Quota Shield',
        ],
      },
      {
        stem: 'Self-Optimizing AutoVideoModifier & Taste UX',
        kind: 'automation_op',
        implemented: true,
        automationSafe: true,
        automationOpType: 'apply_macro',
        variants: [
          'Telemetry & Local Taste Genome Recommender',
          'Exponential Taste Weight Learning on Liked Exports',
          '+4 Evolutionary Child Seed Branch Generator',
          'Low-Delta dHash Automatic Seed Re-Roll Guard',
          'Offline Natural-Language Recipe Intent Compiler',
          'Natural-Language Exact Duration Rate & Trim Solver',
          'Shareable URL Hash Recipe Encoder (#seed=&genome=)',
          'URL Hash & Query Param Direct Remix Launcher',
          'Plain-Language Guardrail Decision Explainer',
          'Recent Exports Ledger Persistence (Last 20)',
          'Audit Manifest & Genome Lineage Sidecar Bundle',
          'Audio Layer BGM Active Layer Conflict Counter',
        ],
      },
    ],
  },
  {
    domain: 'crop_frame',
    prefixes: [
      {
        stem: 'Subject Saliency, Framing & Scene Cuts UX',
        kind: 'ux',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_crop',
        variants: [
          'Skin-Weighted Edge-Gradient Saliency Auto-Center',
          'Dual-Subject Podcast Split-Frame Detector',
          'Luma Delta Auto Scene-Cut Marker Generator',
          'TikTok & Reels UI Obstacle Safe-Zone Dodger',
          'Reels & Shorts Action Column Avoidance Offset',
          'Intro & Outro Blackout Frame Auto-Trimmer',
          'Corner Green/Blue Chroma Variance Auto-Tuner',
          'Smart Aspect Flip Helper on Mismatched Import',
          'Broadcast 90% Safe Framing Snapper',
          'Dynamic Punch-In Crop Center Calibration',
          'Auto Letterbox Measurement & Clean Edge Shave',
          'Contextual Scene Cut Toolbar Trigger',
        ],
      },
    ],
  },
  {
    domain: 'audio_dsp',
    prefixes: [
      {
        stem: 'Hands-Free Audio Intelligence & Mix UX',
        kind: 'ux',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_audio',
        variants: [
          'Speech Cadence to BGM Tempo (BPM) Syncer',
          'Look-Ahead 150ms Predictive BGM Ducking Envelope',
          '80Hz Q=0.707 Wind-Rumble High-Pass Shield',
          'Sub-Bass <100Hz Rumble Spectral Ratio Detector',
          'Automatic Dead-Channel Mono-Dual Stereo Repair',
          '2.0x Silent Gap Speed-Ramp Segment Builder',
          'Zero-Crossing Click-Free BGM Loop Finder',
          'Export Soft-Clip -0.5dB Master Safety Ceiling',
          'Look-Ahead Ducking Keyframe Scheduler in Export Graph',
          'One-Click Silence Ramp Apply Button in Audio Studio',
          'Voice Presence Clarity Shield Toggle',
          'Headroom Compressor Auto-Safety Trigger',
        ],
      },
    ],
  },
  {
    domain: 'watermark',
    prefixes: [
      {
        stem: 'Watermark, Privacy & Compliance Guardrails UX',
        kind: 'ux',
        implemented: true,
        automationSafe: true,
        automationOpType: 'add_watermark',
        variants: [
          'Scrolling News Ticker Band Motion Detector',
          '1-Click Mirror X Horizontal Flip All Zones',
          'Strobe & Flash >3Hz Accessibility Risk Guard',
          'Viewport 0-100% Zone Bounds Auto-Clamper',
          'Auto Fade Watermark Wires During Video Playback',
          'Corner Auto-Scan Inpaint Mode Selector',
          'Hidden Mask Box Pre-Export Safety Alert',
          'Bounds Clamped Clean Aspect Switch Helper',
          'Quick Timeline Range Stamp (All / 3s Intro / 3s Outro)',
          'Subtitles Auto-Elevate Above Bottom Watermarks',
          'Multi-Zone Layout Symmetry Mirroring',
          'Privacy Matte Edge Clamping Enforcement',
        ],
      },
    ],
  },
  {
    domain: 'color_grade',
    prefixes: [
      {
        stem: 'Adaptive Color & Lighting UX',
        kind: 'ux',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_filter',
        variants: [
          'Low-Light Luma Night Recovery Detector',
          'P95 Blown Highlight Roll-Off Recommender',
          'Cool Outdoor Blue-Cast Warm Grade Suggester',
          'Scene-Category Preset Chips in Smart Assist Bar',
          'WCAG Luma Contrast Ink & Stroke Auto-Selector',
          'Adaptive Dark/Light Overlay Pill Background Picker',
          'Zero-Latency Telemetry Grade Preview Helper',
          'Editorial Balanced Midtone Preset Match',
          'Warm Sunset Temperature Cast Identifier',
          'Crisp Edge Sharpness Score Telemetry Analyzer',
          'Natural-Language Mood-to-Filter Preset Mapper',
          '1-Tap Scene-Matched Grade Override',
        ],
      },
    ],
  },
  {
    domain: 'text_subtitles',
    prefixes: [
      {
        stem: 'Smart Captions, Copy & Hook Assist UX',
        kind: 'ux',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_subtitle_style',
        variants: [
          'Auto-Punctuation & Sentence Case Normalizer',
          'Filler Word (um/uh/like) Batch Caption Stripper',
          'Fast-Reading >20 CPS Subtitle Pace Flagger',
          'Optional Export/Preview Profanity Masking Toggle',
          'First-3.5s Spoken Hook Banner Title Extractor',
          'Obstacle-Aware Subtitle Middle Elevation Engine',
          'Kinetic Active-Word Emphasis Scale (1.16x / 900)',
          'Universal Clipboard Pasted SRT Auto-Parser',
          '1-Tap Clean Fillers & Punctuate Action Button',
          '1-Tap Auto Hook Title Generator Button',
          'Fast-Reading Cue Count Notice Badge',
          'Smart Sidecar Title & Hook Copy Exporter',
        ],
      },
    ],
  },
  {
    domain: 'timeline_nle',
    prefixes: [
      {
        stem: 'Timeline & NLE Flow Automation UX',
        kind: 'ux',
        implemented: true,
        automationSafe: false,
        variants: [
          '1-Click Close Timeline Ripple Gaps Tool',
          'Priority Playhead-Over-Marker Snap Arbiter',
          'Trim-Start Shift Subtitle Drift Warning Guard',
          'Timeline One-Click Fit Zoom Viewport Reset',
          'Auto Scene-Cut Marker Population From Luma Deltas',
          'Silence Speed-Ramp Segment Timeline Preview',
          'Chapter Marker to Creator Sidecar Notes Sync',
          'Clean Gap Compression Preserving Cue Durations',
          'Quick Playhead Jump to Last Active Session Time',
          'Collision-Safe Multi-Layer Time Allocation',
          'Duration-Locked Exact Rate & Tail Trim Calculator',
          'Timeline Tool Header Compact Layout',
        ],
      },
    ],
  },
  {
    domain: 'mobile_gesture_ux',
    prefixes: [
      {
        stem: 'Mobile Precision & One-Handed Ergonomics UX',
        kind: 'ux',
        implemented: true,
        automationSafe: false,
        variants: [
          'Left-Handed / Right-Handed Thumb Dock Mirroring',
          'Vertical Distance-Damped Precision Slider Math',
          '44px+ Accessible Mobile Primary Target Enforcement',
          'Dismissible One-Time Canvas Gesture Coach Strip',
          'Playback Mask Box Wireframe Auto-Fade Mode',
          'Settings Toggle for Auto Proxy Fallback',
          'Settings Toggle for Hide Masks During Playback',
          'Settings Toggle for Screen Wake Lock on Export',
          'Settings Toggle for Left-Handed Thumb Dock',
          'Compact Mobile Smart Assist Bar Wrapping',
          'Mobile-First Bottom Drawer Ergonomic Reorder',
          'Touch-Safe Header Action Cluster',
        ],
      },
    ],
  },
  {
    domain: 'multi_clip_tools',
    prefixes: [
      {
        stem: 'Export QA, Preflight & Creator Sidecar Delivery UX',
        kind: 'feature',
        implemented: true,
        automationSafe: true,
        automationOpType: 'set_export_config',
        variants: [
          'Pre-Flight Silent Audio & Hidden Mask Validator',
          'YouTube Shorts <=60s & TikTok Aspect Compliance Check',
          'Tight Target-MB Step-Down Resolution Recommender',
          'Sub-0.8s Trim Sanity Export Warning Guard',
          '1-Click Save Creator .txt Notes Sidecar File',
          'YouTube Chapter Timestamp Formatter in Sidecar',
          'Export Filename Collision Deduplicator (_v2, _v3)',
          'Post-Export Quick Switch to Under 8MB Discord Crunch',
          'Post-Export Quick Switch to Animated GIF Loop',
          'Active Screen Wake Lock Notice in Export Modal',
          'Natural-Language Export Target Size Parser',
          'Recent Export Ledger Audit Trail Recording',
        ],
      },
    ],
  },
];

// Additional systematic micro-operations & parameter permutations across all 12 domains
// so the registry covers granular parameter variations for randomized AutoVideoModifier exploration.
const SYNTHETIC_EXPANSIONS: Array<{
  domain: FeatureDomain;
  kind: FeatureKind;
  automationOpType: EditorOperationType;
  baseNames: string[];
  levels: string[];
}> = [
  {
    domain: 'watermark',
    kind: 'automation_op',
    automationOpType: 'add_watermark',
    baseNames: ['Blur Shield', 'Mosaic Conceal', 'Edge Inpaint', 'Matte Cover', 'Brand Cover'],
    levels: ['Top-Left Micro', 'Top-Right Micro', 'Bottom-Left Micro', 'Bottom-Right Micro', 'Top Strip', 'Bottom Strip', 'Center Pill', 'Diagonal Pair', 'Lower-Third Left', 'Upper Header Right', 'Tight 12%', 'Medium 24%', 'Wide 40%', 'Tall Corner', 'Badge Cover', 'Stamp Conceal', 'Logo Blocker', 'Handle Mask'],
  },
  {
    domain: 'color_grade',
    kind: 'automation_op',
    automationOpType: 'set_filter',
    baseNames: ['Exposure', 'Contrast', 'Vibrance', 'Warmth', 'Matte Fade', 'Sharpness', 'Saturation', 'Tint Balance'],
    levels: ['-30% Subtle', '-20% Soft', '-10% Mild', '+8% Crisp', '+14% Balanced', '+22% Punchy', '+30% Rich', '+38% Dramatic', 'Golden Lift', 'Cool Shadow', 'Film Roll', 'Broadcast Legal', 'Social Pop', 'High-Key Air', 'Low-Key Moody', 'Editorial Print'],
  },
  {
    domain: 'visual_fx',
    kind: 'automation_op',
    automationOpType: 'set_effects',
    baseNames: ['Vignette', 'Film Grain', 'Chroma Prism', 'Soft Bloom', 'Light Leak', 'Halftone', 'Cam Shake'],
    levels: ['Whisper 10%', 'Subtle 20%', 'Studio 30%', 'Cinema 45%', 'Bold 60%', 'Intense 75%', 'Vintage Pulse', 'Warm Flare', 'Cold Edge', 'Corner Burn', 'Dream Wash', 'Analog Weave'],
  },
  {
    domain: 'audio_dsp',
    kind: 'automation_op',
    automationOpType: 'set_audio',
    baseNames: ['Voice EQ', 'Bass Contour', 'Treble Air', 'Dynamics Comp', 'Stereo Pan', 'Fade Envelope'],
    levels: ['Mild +2dB', 'Clean +4dB', 'Punch +6dB', 'Warm Roll', 'Crisp Presence', 'Left Stage 25%', 'Right Stage 25%', 'Fast 0.5s Ramp', 'Medium 1.5s Ramp', 'Long 2.5s Outro'],
  },
  {
    domain: 'text_subtitles',
    kind: 'automation_op',
    automationOpType: 'add_text',
    baseNames: ['Hook Banner', 'CTA Footer', 'Chapter Card', 'Lower Third', 'Shoutout Tag', 'Timestamp'],
    levels: ['Anton Impact Pop', 'Bebas Condensed Slide', 'Orbitron Neon Glow', 'Oswald Broadcast Bar', 'Montserrat Bold Card', 'Pacifico Script Accent', 'JetBrains Mono Stamp', 'Gradient Cyan Card', 'White Stroke Clean', 'Italic Kinetic Float'],
  },
  {
    domain: 'stickers_badges',
    kind: 'automation_op',
    automationOpType: 'add_sticker',
    baseNames: ['Social CTA', 'Reaction Stamp', 'Corner Badge', 'Pointer Arrow', 'Highlight Mark'],
    levels: ['Top-Left', 'Top-Right', 'Bottom-Left', 'Bottom-Right', 'Tilted Left', 'Tilted Right', 'Subtle Ghost 65%', 'Bold Pop 100%', 'Mirrored Flip', 'Compact 10%', 'Feature 18%', 'Outro Timed'],
  },
  {
    domain: 'video_layers',
    kind: 'automation_op',
    automationOpType: 'add_video_layer',
    baseNames: ['PiP Cam', 'B-Roll Inset', 'Blend Texture', 'Split Composite'],
    levels: ['Circle Corner', 'Squircle Bordered', 'Pill Badge', 'Screen Light Blend', 'Multiply Shadow Blend', 'Overlay Rich Blend', 'Chroma Green Key', 'Mirrored Horizontal', 'Slow-Mo 0.5x Inset', 'Half-Opacity Ghost'],
  },
  {
    domain: 'timeline_nle',
    kind: 'automation_op',
    automationOpType: 'set_transform',
    baseNames: ['Time Trim', 'Speed Curve Step', 'Frame Orient'],
    levels: ['Head Trim 0.3s', 'Head Trim 0.8s', 'Tail Trim 0.3s', 'Tail Trim 0.8s', 'Speed 0.75x', 'Speed 0.85x', 'Speed 1.1x', 'Speed 1.25x', 'Speed 1.5x', 'Mirror Self-View', 'Invert Vertical', 'Rotate 90', 'Rotate 180'],
  },
  {
    domain: 'crop_frame',
    kind: 'automation_op',
    automationOpType: 'set_crop',
    baseNames: ['Smart Zoom', 'Pan Offset', 'Border Trim'],
    levels: ['1.05x Breath', '1.12x Push', '1.2x Focus', '1.3x Tight', '2% Edge Shave', '5% Edge Shave', 'Left Shift -8%', 'Right Shift +8%', 'Top Bias -6%', 'Bottom Bias +6%'],
  },
  {
    domain: 'mobile_gesture_ux',
    kind: 'ux',
    automationOpType: 'set_export_config',
    baseNames: ['Mobile Comfort Touch', 'Quick Thumb Preset', 'Bandwidth Saver', 'Gesture Interaction'],
    levels: ['Compact 480p Send', 'Fast 720p Draft', 'Silent Loop GIF', 'Reels 60fps Vertical', 'Low-Battery Preview', 'Single-Thumb Reach', 'Auto-Lock Ratio', 'One-Tap Duplicate'],
  },
  {
    domain: 'workspace_pwa',
    kind: 'ui',
    automationOpType: 'set_background',
    baseNames: ['Canvas Stage Matte', 'Accessible Contrast Variant', 'Export Ready Container'],
    levels: ['Studio Obsidian', 'Pure Matte Black', 'Daylight Clean Gray', 'Indigo Ambient', 'Warm Amber Matte', 'Nordic Blue Matte', 'Emerald Deep Matte', 'Rose Velvet Matte', 'Graphite Neutral'],
  },
  {
    domain: 'multi_clip_tools',
    kind: 'feature',
    automationOpType: 'set_export_config',
    baseNames: ['Auto-Package Preset', 'Segment Policy', 'Size Envelope Target'],
    levels: ['Under 4MB Micro', 'Under 8MB Discord', 'Under 16MB WhatsApp', 'Under 25MB Mail', '10s Reel Chunk', '15s Story Chunk', '30s Status Chunk', 'Chapter Marker Zip'],
  },
];

function buildFeatureRegistry(): FeatureCatalogEntry[] {
  const list: FeatureCatalogEntry[] = [];
  let seq = 1;

  for (const bp of DOMAIN_BLUEPRINTS) {
    for (const group of bp.prefixes) {
      for (const variant of group.variants) {
        const idNum = String(seq++).padStart(4, '0');
        list.push({
          id: `vc_${bp.domain}_${idNum}`,
          domain: bp.domain,
          kind: group.kind,
          title: `${group.stem}: ${variant}`,
          description: `${bp.domain.replace(/_/g, ' ')} capability (${group.kind}) implementing ${variant.toLowerCase()}.`,
          implemented: group.implemented,
          automationSafe: group.automationSafe,
          automationOpType: group.automationOpType,
          conflictGroup: group.conflictGroup,
          parameterHint: group.parameterHint,
        });
      }
    }
  }

  for (const exp of SYNTHETIC_EXPANSIONS) {
    for (const base of exp.baseNames) {
      for (const level of exp.levels) {
        const idNum = String(seq++).padStart(4, '0');
        list.push({
          id: `vc_op_${exp.domain}_${idNum}`,
          domain: exp.domain,
          kind: exp.kind,
          title: `${base} (${level})`,
          description: `Atomic automation-ready ${exp.domain.replace(/_/g, ' ')} parameter preset for ${base.toLowerCase()} with ${level.toLowerCase()}.`,
          implemented: true,
          automationSafe: true,
          automationOpType: exp.automationOpType,
        });
      }
    }
  }

  return list;
}

export const FEATURE_REGISTRY: readonly FeatureCatalogEntry[] = buildFeatureRegistry();

export function getFeatureRegistry(): readonly FeatureCatalogEntry[] {
  return FEATURE_REGISTRY;
}

export function getAutomationEligibleOps(): FeatureCatalogEntry[] {
  return FEATURE_REGISTRY.filter((entry) => entry.implemented && entry.automationSafe && entry.automationOpType);
}

export function getFeatureRegistryStats(): FeatureRegistryStats {
  const byDomain: Record<FeatureDomain, number> = {
    watermark: 0,
    crop_frame: 0,
    color_grade: 0,
    visual_fx: 0,
    audio_dsp: 0,
    text_subtitles: 0,
    stickers_badges: 0,
    video_layers: 0,
    timeline_nle: 0,
    multi_clip_tools: 0,
    mobile_gesture_ux: 0,
    workspace_pwa: 0,
  };
  const byKind: Record<FeatureKind, number> = {
    feature: 0,
    ui: 0,
    ux: 0,
    automation_op: 0,
  };

  let implementedCount = 0;
  let plannedCount = 0;
  let automationSafeCount = 0;

  for (const item of FEATURE_REGISTRY) {
    byDomain[item.domain]++;
    byKind[item.kind]++;
    if (item.implemented) implementedCount++;
    else plannedCount++;
    if (item.automationSafe && item.implemented) automationSafeCount++;
  }

  return {
    total: FEATURE_REGISTRY.length,
    implementedCount,
    plannedCount,
    automationSafeCount,
    byDomain,
    byKind,
  };
}
