import React, { useRef, useState } from 'react';
import {
  Layers,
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
  Upload,
  FlipHorizontal,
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

  const handleAddPiP = (preset: 'bottom_right' | 'top_left' | 'split_screen' | 'circle_cam') => {
    let x = 68;
    let y = 62;
    let width = 28;
    let height = 32;
    let maskShape: VideoLayerItem['maskShape'] = 'rect';

    if (preset === 'top_left') {
      x = 5;
      y = 6;
    } else if (preset === 'split_screen') {
      x = 50;
      y = 0;
      width = 50;
      height = 100;
    } else if (preset === 'circle_cam') {
      x = 70;
      y = 64;
      width = 24;
      height = 24;
      maskShape = 'circle';
    }

    onAddVideoLayer({
      id: `vlayer_${Date.now()}`,
      name: `PiP Layer ${videoLayers.length + 1}`,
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
      maskShape,
    });
  };

  const handleAddMusicPreset = (
    preset: AudioLayerItem['presetMusic'],
    name: string
  ) => {
    onAddAudioLayer({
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
      pan: 0,
    });
  };

  const handleCustomVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    onAddVideoLayer({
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
      maskShape: 'rect',
    });
    e.target.value = '';
  };

  const handleCustomAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    onAddAudioLayer({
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
      pan: 0,
    });
    e.target.value = '';
  };

  return (
    <div className="space-y-4 text-neutral-200">
      <input ref={fileInputRef} type="file" accept="video/*,image/*" onChange={handleCustomVideoUpload} className="hidden" />
      <input ref={audioInputRef} type="file" accept="audio/*" onChange={handleCustomAudioUpload} className="hidden" />

      <div className="p-3.5 bg-gradient-to-r from-indigo-950/40 via-purple-950/40 to-neutral-900 rounded-xl border border-indigo-500/30">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-500/20 text-indigo-400 rounded-lg border border-indigo-500/30">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide">Multi-Track Layers & Overlaps</h3>
            <p className="text-xs text-neutral-400">PiP video cams, Chroma Key green screen & overlapping audio</p>
          </div>
        </div>
      </div>

      {/* Subtabs */}
      <div className="flex items-center gap-1.5 p-1 bg-neutral-950 rounded-xl border border-neutral-800">
        <button
          onClick={() => setActiveSubTab('video')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 ${
            activeSubTab === 'video' ? 'bg-indigo-600 text-white shadow-sm' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Video className="w-3.5 h-3.5" />
          <span>Video PiP ({videoLayers.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('audio')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 ${
            activeSubTab === 'audio' ? 'bg-indigo-600 text-white shadow-sm' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Music className="w-3.5 h-3.5" />
          <span>Audio ({audioLayers.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('overview')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 ${
            activeSubTab === 'overview' ? 'bg-indigo-600 text-white shadow-sm' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Stack</span>
        </button>
      </div>

      {activeSubTab === 'video' && (
        <div className="space-y-3">
          <div className="p-3 bg-neutral-900 border border-neutral-800 rounded-xl space-y-2">
            <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider block">
              1-Click Picture-in-Picture Presets
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => handleAddPiP('bottom_right')}
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-indigo-500 rounded-lg text-left"
              >
                <div className="text-xs font-bold text-white">Bottom-Right</div>
                <div className="text-[10px] text-neutral-400">Reaction Cam</div>
              </button>
              <button
                onClick={() => handleAddPiP('circle_cam')}
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-indigo-500 rounded-lg text-left"
              >
                <div className="text-xs font-bold text-white">Circle Facecam</div>
                <div className="text-[10px] text-neutral-400">Rounded Bubble</div>
              </button>
              <button
                onClick={() => handleAddPiP('split_screen')}
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-indigo-500 rounded-lg text-left"
              >
                <div className="text-xs font-bold text-white">Split 50/50</div>
                <div className="text-[10px] text-neutral-400">Side by Side</div>
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-2 bg-indigo-950/40 hover:bg-indigo-900/50 border border-indigo-500/40 rounded-lg text-left"
              >
                <div className="text-xs font-bold text-indigo-300 flex items-center gap-1">
                  <Upload className="w-3 h-3" />
                  <span>Upload Clip</span>
                </div>
                <div className="text-[10px] text-neutral-400">MP4 / WebM / Img</div>
              </button>
            </div>
          </div>

          {videoLayers.length === 0 ? (
            <div className="p-6 text-center bg-neutral-950/60 rounded-xl border border-neutral-800/80 text-xs text-neutral-400">
              No overlay video layers added yet.
            </div>
          ) : (
            videoLayers.map((layer) => (
              <div key={layer.id} className="p-3.5 bg-neutral-900 border border-neutral-800 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button onClick={() => onUpdateVideoLayer(layer.id, { isActive: !layer.isActive })} className="text-neutral-400 hover:text-white">
                      {layer.isActive ? <Eye className="w-4 h-4 text-emerald-400" /> : <EyeOff className="w-4 h-4 text-neutral-600" />}
                    </button>
                    <input
                      type="text"
                      value={layer.name}
                      onChange={(e) => onUpdateVideoLayer(layer.id, { name: e.target.value })}
                      className="bg-transparent text-xs font-bold text-white border-b border-transparent hover:border-neutral-700 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onUpdateVideoLayer(layer.id, { flipHorizontal: !layer.flipHorizontal })}
                      className={`p-1 rounded ${layer.flipHorizontal ? 'text-indigo-400 bg-indigo-950/60' : 'text-neutral-500 hover:text-white'}`}
                      title="Mirror Flip"
                    >
                      <FlipHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => onDeleteVideoLayer(layer.id)} className="p-1 text-neutral-500 hover:text-rose-400">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Mask Shape */}
                <div>
                  <label className="text-[10px] text-neutral-400 block mb-1">Mask Shape</label>
                  <div className="grid grid-cols-4 gap-1 text-[10px]">
                    {(['rect', 'circle', 'squircle', 'pill'] as const).map((shape) => (
                      <button
                        key={shape}
                        onClick={() => onUpdateVideoLayer(layer.id, { maskShape: shape })}
                        className={`py-1 rounded border capitalize font-semibold ${
                          (layer.maskShape || 'rect') === shape
                            ? 'bg-indigo-600 text-white border-indigo-400'
                            : 'bg-neutral-950 text-neutral-400 border-neutral-800'
                        }`}
                      >
                        {shape}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Timing */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-neutral-400 block mb-1">Start (s)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max={safeDuration}
                      value={layer.startTime}
                      onChange={(e) => onUpdateVideoLayer(layer.id, { startTime: Math.max(0, parseFloat(e.target.value) || 0) })}
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-neutral-400 block mb-1">End (s)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max={safeDuration}
                      value={layer.endTime}
                      onChange={(e) => onUpdateVideoLayer(layer.id, { endTime: Math.min(safeDuration, parseFloat(e.target.value) || safeDuration) })}
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                </div>

                {/* Opacity & Rotation */}
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-neutral-800/80 text-[10px]">
                  <div>
                    <div className="flex justify-between text-neutral-400 mb-1">
                      <span>Opacity</span>
                      <span>{Math.round(layer.opacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.05"
                      value={layer.opacity}
                      onChange={(e) => onUpdateVideoLayer(layer.id, { opacity: parseFloat(e.target.value) })}
                      className="w-full accent-indigo-500 h-1"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-neutral-400 mb-1">
                      <span>Tilt / Rotate</span>
                      <span>{layer.rotation || 0}°</span>
                    </div>
                    <input
                      type="range"
                      min="-45"
                      max="45"
                      value={layer.rotation || 0}
                      onChange={(e) => onUpdateVideoLayer(layer.id, { rotation: Number(e.target.value) })}
                      className="w-full accent-indigo-500 h-1"
                    />
                  </div>
                </div>

                {/* Chroma Key Green Screen */}
                <div className="pt-1 border-t border-neutral-800/80 text-xs space-y-2">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-[11px] font-semibold text-emerald-300">Chroma Key (Green Screen Removal)</span>
                    <input
                      type="checkbox"
                      checked={Boolean(layer.chromaKeyEnabled)}
                      onChange={(e) => onUpdateVideoLayer(layer.id, { chromaKeyEnabled: e.target.checked })}
                      className="w-3.5 h-3.5 accent-emerald-500"
                    />
                  </label>

                  {layer.chromaKeyEnabled && (
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={layer.chromaKeyColor || '#00ff00'}
                        onChange={(e) => onUpdateVideoLayer(layer.id, { chromaKeyColor: e.target.value })}
                        className="w-7 h-6 bg-transparent border border-neutral-700 rounded cursor-pointer"
                      />
                      <input
                        type="range"
                        min="10"
                        max="120"
                        value={layer.chromaKeyTolerance || 42}
                        onChange={(e) => onUpdateVideoLayer(layer.id, { chromaKeyTolerance: Number(e.target.value) })}
                        className="flex-1 accent-emerald-500 h-1"
                        title="Key Tolerance"
                      />
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeSubTab === 'audio' && (
        <div className="space-y-3">
          <div className="p-3 bg-neutral-900 border border-neutral-800 rounded-xl space-y-2">
            <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider block">
              1-Click Synthesized BGM Tracks
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => handleAddMusicPreset('lofi_chill', 'Lo-Fi Chill Beat')}
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-amber-500 rounded-lg text-left"
              >
                <div className="text-xs font-bold text-amber-300">Lo-Fi Chill</div>
                <div className="text-[10px] text-neutral-400">Warm Rhodes Chord</div>
              </button>
              <button
                onClick={() => handleAddMusicPreset('synthwave_retro', 'Synthwave Pulse')}
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-fuchsia-500 rounded-lg text-left"
              >
                <div className="text-xs font-bold text-fuchsia-300">Synthwave</div>
                <div className="text-[10px] text-neutral-400">80s Pulse Saw</div>
              </button>
              <button
                onClick={() => handleAddMusicPreset('trap_beat', 'Trap 808 Drone')}
                className="p-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 hover:border-cyan-500 rounded-lg text-left"
              >
                <div className="text-xs font-bold text-cyan-300">Trap 808 Bass</div>
                <div className="text-[10px] text-neutral-400">Deep Sub Groove</div>
              </button>
              <button
                onClick={() => audioInputRef.current?.click()}
                className="p-2 bg-purple-950/40 hover:bg-purple-900/50 border border-purple-500/40 rounded-lg text-left"
              >
                <div className="text-xs font-bold text-purple-300 flex items-center gap-1">
                  <Upload className="w-3 h-3" />
                  <span>Upload Audio</span>
                </div>
                <div className="text-[10px] text-neutral-400">MP3 / WAV / M4A</div>
              </button>
            </div>
          </div>

          {audioLayers.length === 0 ? (
            <div className="p-6 text-center bg-neutral-950/60 rounded-xl border border-neutral-800/80 text-xs text-neutral-400">
              No overlapping audio tracks added yet.
            </div>
          ) : (
            audioLayers.map((layer) => (
              <div key={layer.id} className="p-3.5 bg-neutral-900 border border-neutral-800 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Music className="w-4 h-4 text-cyan-400" />
                    <input
                      type="text"
                      value={layer.name}
                      onChange={(e) => onUpdateAudioLayer(layer.id, { name: e.target.value })}
                      className="bg-transparent text-xs font-bold text-white border-b border-transparent hover:border-neutral-700 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onUpdateAudioLayer(layer.id, { isSolo: !layer.isSolo })}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        layer.isSolo ? 'bg-amber-500 text-neutral-950' : 'bg-neutral-800 text-neutral-400 hover:text-white'
                      }`}
                    >
                      SOLO
                    </button>
                    <button
                      onClick={() => onUpdateAudioLayer(layer.id, { isMuted: !layer.isMuted })}
                      className={`p-1 rounded ${layer.isMuted ? 'text-rose-400 bg-rose-950/60' : 'text-neutral-400 hover:text-white'}`}
                    >
                      {layer.isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <button onClick={() => onDeleteAudioLayer(layer.id)} className="p-1 text-neutral-500 hover:text-rose-400">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div>
                    <div className="flex justify-between text-neutral-400 mb-1">
                      <span>Volume</span>
                      <span>{Math.round(layer.volume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="2"
                      step="0.05"
                      value={layer.volume}
                      onChange={(e) => onUpdateAudioLayer(layer.id, { volume: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400 h-1"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-neutral-400 mb-1">
                      <span>Stereo Pan (L↔R)</span>
                      <span>{(layer.pan || 0).toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min="-1"
                      max="1"
                      step="0.1"
                      value={layer.pan || 0}
                      onChange={(e) => onUpdateAudioLayer(layer.id, { pan: parseFloat(e.target.value) })}
                      className="w-full accent-emerald-400 h-1"
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeSubTab === 'overview' && (
        <div className="space-y-2 text-xs">
          <div className="p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold text-white">
              <Type className="w-4 h-4 text-amber-400" />
              Title & Text Overlays
            </span>
            <span className="font-mono text-neutral-400">{texts.length} active</span>
          </div>
          <div className="p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold text-white">
              <Smile className="w-4 h-4 text-pink-400" />
              Stickers & Badges
            </span>
            <span className="font-mono text-neutral-400">{stickers.length} active</span>
          </div>
          <div className="p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold text-white">
              <Video className="w-4 h-4 text-indigo-400" />
              PiP Video Overlays
            </span>
            <span className="font-mono text-neutral-400">{videoLayers.length} active</span>
          </div>
          <div className="p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold text-white">
              <Droplet className="w-4 h-4 text-cyan-400" />
              Watermark Covers
            </span>
            <span className="font-mono text-neutral-400">{zones.length} active</span>
          </div>
          <div className="p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold text-white">
              <Music className="w-4 h-4 text-emerald-400" />
              Audio Tracks
            </span>
            <span className="font-mono text-neutral-400">{audioLayers.length} active</span>
          </div>
        </div>
      )}
    </div>
  );
};
