#!/usr/bin/env python3
"""Render sampled game terrain; optional analysis dependency: numpy + matplotlib."""
from pathlib import Path
import json
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap

root = Path(__file__).resolve().parents[1]
data = json.loads((root / 'docs/maps/terrain-review.json').read_text())
x, z, h = np.array(data['xs']), np.array(data['zs']), np.array(data['heights'])
cmap = LinearSegmentedColormap.from_list('mineral', ['#363d57', '#71657e', '#a48f9b', '#d8c4b5'])
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 11, 'axes.labelcolor': '#303546', 'text.color': '#303546', 'xtick.color': '#4b5062', 'ytick.color': '#4b5062'})
fig = plt.figure(figsize=(14, 10), facecolor='#f7f7f5', layout='constrained')
grid = fig.add_gridspec(2, 2, height_ratios=[1.6, 1], width_ratios=[1.35, 1])
ax = fig.add_subplot(grid[0, 0])
im = ax.pcolormesh(x, z, h, cmap=cmap, shading='auto', rasterized=True)
contours = ax.contour(x, z, h, levels=np.arange(20, 101, 10), colors='#ebe3df', alpha=.42, linewidths=.7)
ax.clabel(contours, inline=True, fontsize=8, fmt='%d m')
ax.plot([-340, 340], [0, 0], color='#f8f4e8', lw=2, label='Measured centre profile')
ax.scatter([-340, 340], [0, 0], s=90, marker='o', c=['#8be8df', '#ffc16e'], edgecolors='#253447', linewidths=1.3, zorder=6)
ax.text(-340, 36, 'HOME', ha='center', color='#17283e', fontsize=10, weight='bold', bbox={'facecolor': '#c8f1e9', 'edgecolor': 'none', 'pad': 3})
ax.text(340, 36, 'ENEMY', ha='center', color='#17283e', fontsize=10, weight='bold', bbox={'facecolor': '#ffe0b1', 'edgecolor': 'none', 'pad': 3})
ax.set_aspect('equal')
ax.set(xlabel='X position (m)', ylabel='Z position (m)', xlim=(-512, 512), ylim=(-512, 512))
ax.set_title('Existing terrain: a ridge between two basins', loc='left', pad=14, fontsize=14)
bar = fig.colorbar(im, ax=ax, shrink=.85, pad=.025)
bar.set_label('Height (m)')

notes = fig.add_subplot(grid[0, 1]); notes.axis('off')
notes.text(0, 1, 'The ground is already doing the work.', fontsize=18, weight='bold', va='top')
notes.text(0, .87, '55 m home pad\n~16 m first trough\n59.5 m central crest', fontsize=20, linespacing=1.7, va='top')
notes.text(0, .50, 'About 39 m of descent exists before the next climb.\n\nThe proposed art pass makes that shape visible:\nworld-anchored mineral texture, broad strata,\nlight across the slope and sparse nearby details.\n\nContour lines are analysis marks only.\nThey are not proposed overlays for the game.', fontsize=12, linespacing=1.55, va='top')
notes.text(0, .08, 'Source: terrain.js, sampled through heightAt().\nIllustrations are art targets; this plot is geometry.', fontsize=10, color='#626778', va='top')

profile = fig.add_subplot(grid[1, 0])
px = np.array([p['x'] for p in data['profile']]); py = np.array([p['height'] for p in data['profile']])
profile.fill_between(px, py, 0, color='#e7e0e5')
profile.plot(px, py, lw=2.4, color='#75617b')
for vx, label, va, shift in [(-340, 'Home\n55 m', 'bottom', 5), (-175, 'Trough\n~16 m', 'bottom', 5), (0, 'Central crest\n59.5 m', 'bottom', 5), (340, 'Enemy\n55 m', 'bottom', 5)]:
    v = next(v for v in data['views'] if v['x'] == vx)
    profile.scatter(vx, v['height'], color='#4a425b', s=23, zorder=5)
    profile.annotate(label, (vx, v['height']), (0, shift), textcoords='offset points', ha='center', va=va, fontsize=10)
profile.set(xlim=(-375, 375), ylim=(0, 84), xlabel='X position along Z = 0 (m)', ylabel='Height (m)')
profile.set_title('Centre profile — vertical scale enlarged for inspection', loc='left', fontsize=13, pad=12)
profile.grid(axis='y', alpha=.16)

speed = fig.add_subplot(grid[1, 1])
for suit, color in zip(data['run']['results'], ['#2b7984', '#977251', '#766c9e']):
    speed.plot([s['seconds'] for s in suit['samples']], [s['speedKmh'] for s in suit['samples']], label=suit['suit'].capitalize(), color=color, lw=2)
speed.set(xlabel='Time (s)', ylabel='Speed (km/h)', xlim=(1, 12), ylim=(0, 150))
speed.set_title('Scripted descent: ski + forward, no jets', loc='left', fontsize=13, pad=12)
speed.grid(alpha=.16); speed.legend(frameon=False, loc='lower right')
fig.suptitle('RELAY VALLEY / GRADE AND SPEED REVIEW', x=.035, ha='left', fontsize=20, weight='bold')
target = root / 'docs/maps/relay-valley-relief.png'
fig.savefig(target, dpi=150, facecolor=fig.get_facecolor())
print(target)
