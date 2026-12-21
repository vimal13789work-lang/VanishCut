import React, { useRef, useState } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Volume2,
  VolumeX,
  Music,
  Video,
  Type,
  Smile,
  Droplet,
  Move,
  Maximize2,
  Sliders,
  Sparkles,
  Radio,
  Repeat,
  Upload,
  Check,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AudioLayerItem, VideoLayerItem, WatermarkZone, TextOverlayItem, StickerOverlayItem } from '../types/editor';

interface LayerManagerPanelProps {
  videoLayers: VideoLayerItem[];
  onAddVideoLayer: (layer: VideoLayerItem) => void;
  onUpdateVideoLayer: (id: string, updates: Partial<VideoLayerItem>) => void;
  onDeleteVideoLayer: (id: string) => void;
  audioLayers: AudioLayerItem[];
  onAddAudioLayer: (layer: AudioLayerItem) => void;
  onUpdateAudioLayer: (id: string, updates: Partial<AudioLayerItem>) => void;
  onDeleteAudioLayer: (id: string) => void;
  currentTime: number;
  duration: number;
  zones: WatermarkZone[];
  texts: TextOverlayItem[];
  stickers: StickerOverlayItem[];
}

export const LayerManagerPanel: React.FC<LayerManagerPanelProps> = ({
  videoLayers,
  onAddVideoLayer,
  onUpdateVideoLayer,
  onDeleteVideoLayer,
  audioLayers,
  onAddAudioLayer,
  onUpdateAudioLayer,
  onDeleteAudioLayer,
  currentTime,
  duration,
  zones,
  texts,
  stickers,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'video' | 'audio' | 'overview'>('video');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const safeDuration = duration || 10;

  // 1-Click PiP Presets
  const handleAddPiP = (preset: 'bottom_right' | 'top_left' | 'split_screen' | 'center') => {
    let x = 68;
    let y = 62;
    let width = 28;
    let height = 32;

    if (preset === 'top_left') {
      x = 5;
      y = 6;
      width = 28;
      height = 32;
    } else if (preset === 'split_screen') {
      x = 50;
      y = 0;
      width = 50;
      height = 100;
    } else if (preset === 'center') {
      x = 25;
      y = 25;
      width = 50;
      height = 50;
    }

    const newLayer: VideoLayerItem = {
      id: `vlayer_${Date.now()}`,
      name: `PiP Overlay ${videoLayers.length + 1}`,
      type: 'pip_video',
      url: '',
      startTime: Math.max(0, currentTime),
      endTime: Math.min(safeDuration, currentTime + 6),
      x,
      y,
      width,
      height,
      opacity: 0.95,
      blendMode: 'normal',
      volume: 1.0,
      isMuted: false,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: '#6366f1',
      hasShadow: true,
      isActive: true,
    };
    onAddVideoLayer(newLayer);
  };

  // 1-Click BGM Music Track
  const handleAddMusicPreset = (
    preset: 'lofi_chill' | 'synthwave_retro' | 'cinematic_epic' | 'ambient_space',
    name: string
  ) => {
    const newAudio: AudioLayerItem = {
      id: `alayer_${Date.now()}`,
      name,
      type: 'bgm',
      presetMusic: preset,
      startTime: 0,
      endTime: safeDuration,
      volume: 0.8,
      isMuted: false,
      isSolo: false,
      fadeIn: 1.5,
      fadeOut: 2.0,
      loop: true,
      isActive: true,
    };
    onAddAudioLayer(newAudio);
  };

  const handleCustomVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const newLayer: VideoLayerItem = {
      id: `vlayer_${Date.now()}`,
      name: file.name.substring(0, 16),
      type: 'pip_video',
      url,
      startTime: currentTime,
      endTime: Math.min(safeDuration, currentTime + 10),
      x: 65,
      y: 60,
      width: 30,
      height: 34,
      opacity: 1,
      blendMode: 'normal',
      volume: 1,
      isMuted: false,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: '#38bdf8',
      hasShadow: true,
      isActive: true,
    };
    onAddVideoLayer(newLayer);
    e.target.value = '';
  };

  const handleCustomAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const newAudio: AudioLayerItem = {
      id: `alayer_${Date.now()}`,
      name: file.name.substring(0, 16),
      type: 'bgm',
      url,
      startTime: currentTime,
      endTime: safeDuration,
      volume: 1.0,
      isMuted: false,
      isSolo: false,
      fadeIn: 1.0,
      fadeOut: 1.5,
      loop: true,
      isActive: true,
    };
    onAddAudioLayer(newAudio);
    e.target.value = '';
  };

  return (
    <div className="space-y-4 text-neutral-200">
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*"
        onChange={handleCustomVideoUpload}
        className="hidden"
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        onChange={handleCustomAudioUpload}
        className="hidden"
      />

      {/* Header Banner */}
      <div className="p-4 bg-gradient-to-r from-indigo-950/40 via-purple-950/40 to-neutral-900 rounded-xl border border-indigo-500/30">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-500/20 text-indigo-400 rounded-lg border border-indigo-500/30">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide">
              Multi-Track Layers & Overlaps
            </h3>
            <p className="text-xs text-neutral-400">
              Stack video B-roll, Picture-in-Picture reaction cams, and overlapping music tracks.
            </p>
          </div>
        </div>
      </div>

      {/* Subtabs Navigation */}
      <div className="flex items-center gap-1.5 p-1 bg-neutral-950 rounded-xl border border-neutral-800">
        <button
          onClick={() => setActiveSubTab('video')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
            activeSubTab === 'video'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Video className="w-3.5 h-3.5" />
          <span>Video PiP ({videoLayers.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('audio')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
            activeSubTab === 'audio'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Music className="w-3.5 h-3.5" />
          <span>Audio Tracks ({audioLayers.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('overview')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
            activeSubTab === 'overview'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Overview</span>
        </button>
      </div>

      {/* 1. VIDEO LAYERS (PiP / B-Roll / Overlays) */}
      {activeSubTab === 'video' && (
        <div className="space-y-3">
          {/* Quick Add Presets */}
          <div className="p-3 bg-neutral-900 border border-neutral-800 rounded-xl space-y-2">
            <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider block">
              1-Click Picture-in-Picture Presets
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                onClick={() => handleAddPiP('bottom_right')}
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-indigo-500 rounded-lg text-left transition-colors"
              >
                <div className="text-xs font-bold text-white">Bottom-Right</div>
                <div className="text-[10px] text-neutral-400">Reaction Cam</div>
              </button>
              <button
                onClick={() => handleAddPiP('top_left')}
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-indigo-500 rounded-lg text-left transition-colors"
              >
                <div className="text-xs font-bold text-white">Top-Left</div>
                <div className="text-[10px] text-neutral-400">Gameplay PiP</div>
              </button>
              <button
                onClick={() => handleAddPiP('split_screen')}
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-indigo-500 rounded-lg text-left transition-colors"
              >
                <div className="text-xs font-bold text-white">Split 50/50</div>
                <div className="text-[10px] text-neutral-400">Side by Side</div>
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-2 bg-indigo-950/40 hover:bg-indigo-900/50 border border-indigo-500/40 rounded-lg text-left transition-colors flex flex-col justify-between"
              >
                <div className="text-xs font-bold text-indigo-300 flex items-center gap-1">
                  <Upload className="w-3 h-3" />
                  <span>Upload Clip</span>
                </div>
                <div className="text-[10px] text-neutral-400">MP4 / GIF</div>
              </button>
            </div>
          </div>

          {/* Active Video Layer Cards */}
          {videoLayers.length === 0 ? (
            <div className="p-6 text-center bg-neutral-950/60 rounded-xl border border-neutral-800/80 text-xs text-neutral-400">
              No overlay video layers added yet. Tap any preset above to add a Picture-in-Picture layer.
            </div>
          ) : (
            videoLayers.map((layer) => (
              <div
                key={layer.id}
                className="p-3.5 bg-neutral-900 border border-neutral-800 rounded-xl space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        onUpdateVideoLayer(layer.id, { isActive: !layer.isActive })
                      }
                      className="text-neutral-400 hover:text-white"
                      title={layer.isActive ? 'Hide Layer' : 'Show Layer'}
                    >
                      {layer.isActive ? (
                        <Eye className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <EyeOff className="w-4 h-4 text-neutral-600" />
                      )}
                    </button>
                    <input
                      type="text"
                      value={layer.name}
                      onChange={(e) =>
                        onUpdateVideoLayer(layer.id, { name: e.target.value })
                      }
                      className="bg-transparent text-xs font-bold text-white border-b border-transparent hover:border-neutral-700 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <button
                    onClick={() => onDeleteVideoLayer(layer.id)}
                    className="p-1 text-neutral-500 hover:text-rose-400 rounded transition-colors"
                    title="Remove Video Layer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Timing & Duration Overlap */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-neutral-400 block mb-1">
                      Start Time (s)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max={safeDuration}
                      value={layer.startTime}
                      onChange={(e) =>
                        onUpdateVideoLayer(layer.id, {
                          startTime: Math.max(0, parseFloat(e.target.value) || 0),
                        })
                      }
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-neutral-400 block mb-1">
                      End Time (s)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max={safeDuration}
                      value={layer.endTime}
                      onChange={(e) =>
                        onUpdateVideoLayer(layer.id, {
                          endTime: Math.min(safeDuration, parseFloat(e.target.value) || safeDuration),
                        })
                      }
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1 text-xs text-white"
                    />
                  </div>
                </div>

                {/* Opacity & Blend Mode */}
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-neutral-800/80">
                  <div>
                    <div className="flex justify-between text-[10px] text-neutral-400 mb-1">
                      <span>Opacity</span>
                      <span>{Math.round(layer.opacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.05"
                      value={layer.opacity}
                      onChange={(e) =>
                        onUpdateVideoLayer(layer.id, {
                          opacity: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-indigo-500 h-1 bg-neutral-800 rounded cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-neutral-400 block mb-1">
                      Blend Mode
                    </label>
                    <select
                      value={layer.blendMode}
                      onChange={(e) =>
                        onUpdateVideoLayer(layer.id, {
                          blendMode: e.target.value as any,
                        })
                      }
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2 py-1 text-xs text-white"
                    >
                      <option value="normal">Normal</option>
                      <option value="screen">Screen (Lighten)</option>
                      <option value="multiply">Multiply (Darken)</option>
                      <option value="overlay">Overlay</option>
                    </select>
                  </div>
                </div>

                {/* Corner Radius & Border */}
                <div className="flex items-center gap-2 pt-1 border-t border-neutral-800/80 text-xs">
                  <div className="flex-1">
                    <span className="text-[10px] text-neutral-400 block mb-1">
                      Rounded Corners: {layer.borderRadius}px
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="24"
                      value={layer.borderRadius}
                      onChange={(e) =>
                        onUpdateVideoLayer(layer.id, {
                          borderRadius: parseInt(e.target.value),
                        })
                      }
                      className="w-full accent-indigo-500 h-1 bg-neutral-800 rounded cursor-pointer"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-neutral-400 block mb-1">Border</span>
                    <input
                      type="color"
                      value={layer.borderColor}
                      onChange={(e) =>
                        onUpdateVideoLayer(layer.id, { borderColor: e.target.value })
                      }
                      className="w-8 h-6 bg-transparent border-0 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. AUDIO & MUSIC LAYERS */}
      {activeSubTab === 'audio' && (
        <div className="space-y-3">
          {/* 1-Click Music Generators */}
          <div className="p-3 bg-neutral-900 border border-neutral-800 rounded-xl space-y-2">
            <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider block">
              1-Click Background Music (100% Offline Synthesized)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                onClick={() => handleAddMusicPreset('lofi_chill', 'Lo-Fi Chill Beat')}
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-amber-500 rounded-lg text-left transition-colors"
              >
                <div className="text-xs font-bold text-amber-300">Lo-Fi Chill</div>
                <div className="text-[10px] text-neutral-400">Warm & Cozy</div>
              </button>
              <button
                onClick={() =>
                  handleAddMusicPreset('synthwave_retro', 'Synthwave Retro Pulse')
                }
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-fuchsia-500 rounded-lg text-left transition-colors"
              >
                <div className="text-xs font-bold text-fuchsia-300">Synthwave</div>
                <div className="text-[10px] text-neutral-400">80s Pulse Beat</div>
              </button>
              <button
                onClick={() =>
                  handleAddMusicPreset('cinematic_epic', 'Cinematic Drone Bass')
                }
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-indigo-500 rounded-lg text-left transition-colors"
              >
                <div className="text-xs font-bold text-indigo-300">Cinematic</div>
                <div className="text-[10px] text-neutral-400">Deep Bass Drone</div>
              </button>
              <button
                onClick={() => audioInputRef.current?.click()}
                className="p-2 bg-purple-950/40 hover:bg-purple-900/50 border border-purple-500/40 rounded-lg text-left transition-colors flex flex-col justify-between"
              >
                <div className="text-xs font-bold text-purple-300 flex items-center gap-1">
                  <Upload className="w-3 h-3" />
                  <span>Upload Audio</span>
                </div>
                <div className="text-[10px] text-neutral-400">MP3 / WAV</div>
              </button>
            </div>
          </div>

          {/* Active Audio Layer Cards */}
          {audioLayers.length === 0 ? (
            <div className="p-6 text-center bg-neutral-950/60 rounded-xl border border-neutral-800/80 text-xs text-neutral-400">
              No overlapping audio tracks added yet. Tap any preset above to add procedural BGM or upload audio.
            </div>
          ) : (
            audioLayers.map((layer) => (
              <div
                key={layer.id}
                className="p-3.5 bg-neutral-900 border border-neutral-800 rounded-xl space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Music className="w-4 h-4 text-cyan-400" />
                    <input
                      type="text"
                      value={layer.name}
                      onChange={(e) =>
                        onUpdateAudioLayer(layer.id, { name: e.target.value })
                      }
                      className="bg-transparent text-xs font-bold text-white border-b border-transparent hover:border-neutral-700 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        onUpdateAudioLayer(layer.id, { isSolo: !layer.isSolo })
                      }
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
                        layer.isSolo
                          ? 'bg-amber-500 text-neutral-950'
                          : 'bg-neutral-800 text-neutral-400 hover:text-white'
                      }`}
                      title="Solo Track"
                    >
                      SOLO
                    </button>
                    <button
                      onClick={() =>
                        onUpdateAudioLayer(layer.id, { isMuted: !layer.isMuted })
                      }
                      className={`p-1 rounded text-neutral-400 hover:text-white ${
                        layer.isMuted ? 'text-rose-400 bg-rose-950/60' : ''
                      }`}
                      title={layer.isMuted ? 'Unmute' : 'Mute'}
                    >
                      {layer.isMuted ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={() => onDeleteAudioLayer(layer.id)}
                      className="p-1 text-neutral-500 hover:text-rose-400 rounded transition-colors"
                      title="Remove Track"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Volume Slider */}
                <div>
                  <div className="flex justify-between text-[10px] text-neutral-400 mb-1">
                    <span>Track Volume</span>
                    <span className="font-mono">{Math.round(layer.volume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="2"
                    step="0.05"
                    value={layer.volume}
                    onChange={(e) =>
                      onUpdateAudioLayer(layer.id, {
                        volume: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-cyan-400 h-1 bg-neutral-800 rounded cursor-pointer"
                  />
                </div>

                {/* Overlap Timing & Fade */}
                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-neutral-800/80">
                  <div>
                    <label className="text-[10px] text-neutral-400 block mb-1">
                      Fade In ({layer.fadeIn}s)
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="4"
                      step="0.5"
                      value={layer.fadeIn}
                      onChange={(e) =>
                        onUpdateAudioLayer(layer.id, {
                          fadeIn: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-cyan-400 h-1 bg-neutral-800 rounded cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-neutral-400 block mb-1">
                      Fade Out ({layer.fadeOut}s)
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="4"
                      step="0.5"
                      value={layer.fadeOut}
                      onChange={(e) =>
                        onUpdateAudioLayer(layer.id, {
                          fadeOut: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-cyan-400 h-1 bg-neutral-800 rounded cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 3. MULTI-LAYER STACK OVERVIEW */}
      {activeSubTab === 'overview' && (
        <div className="space-y-2">
          <div className="text-xs text-neutral-400 mb-2">
            Rendering priority stack (Top to bottom):
          </div>

          {/* Texts */}
          <div className="p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Type className="w-4 h-4 text-amber-400" />
              <span className="font-semibold text-white">Title & Text Overlays</span>
            </div>
            <span className="font-mono text-neutral-400">{texts.length} active</span>
          </div>

          {/* Stickers */}
          <div className="p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Smile className="w-4 h-4 text-pink-400" />
              <span className="font-semibold text-white">Stickers & Badges</span>
            </div>
            <span className="font-mono text-neutral-400">{stickers.length} active</span>
          </div>

          {/* Video PiP Overlays */}
          <div className="p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Video className="w-4 h-4 text-indigo-400" />
              <span className="font-semibold text-white">Picture-in-Picture Video Layers</span>
            </div>
            <span className="font-mono text-neutral-400">{videoLayers.length} active</span>
          </div>

          {/* Watermarks */}
          <div className="p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Droplet className="w-4 h-4 text-cyan-400" />
              <span className="font-semibold text-white">Watermark Removal Boxes</span>
            </div>
            <span className="font-mono text-neutral-400">{zones.length} active</span>
          </div>

          {/* Audio Overlays */}
          <div className="p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Music className="w-4 h-4 text-emerald-400" />
              <span className="font-semibold text-white">Audio Tracks (BGM & SFX)</span>
            </div>
            <span className="font-mono text-neutral-400">{audioLayers.length} active</span>
          </div>
        </div>
      )}
    </div>
  );
};
