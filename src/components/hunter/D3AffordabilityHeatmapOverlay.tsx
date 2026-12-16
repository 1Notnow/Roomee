import React, { useEffect, useId, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import { useMap } from '@vis.gl/react-google-maps';
import { Property } from '../../types/index.ts';
import {
  buildGeoPoints,
  computeNeighborhoodStats,
  createDensityColorScale,
  createRentColorScale,
  estimateLocalAffordability,
  formatCompactKsh,
  HeatmapMode,
  LocalAffordabilityEstimate,
  NeighborhoodAffordabilityStat,
  RENT_CONTOUR_THRESHOLDS,
} from '../../utils/affordabilityHeatmap.ts';

interface D3AffordabilityHeatmapOverlayProps {
  properties: Property[];
  filteredProperties: Property[];
  enabled: boolean;
  mode: HeatmapMode;
  opacity?: number;
  isDark: boolean;
  activeNeighborhood: string | null;
  onHoverEstimate?: (estimate: LocalAffordabilityEstimate | null) => void;
  onSelectNeighborhood?: (neighborhood: NeighborhoodAffordabilityStat) => void;
}

interface ProjectedPoint {
  x: number;
  y: number;
  rent: number;
}

export const D3AffordabilityHeatmapOverlay: React.FC<
  D3AffordabilityHeatmapOverlayProps
> = ({
  properties,
  filteredProperties,
  enabled,
  mode,
  opacity = 0.78,
  isDark,
  activeNeighborhood,
  onHoverEstimate,
  onSelectNeighborhood,
}) => {
  const map = useMap();
  const rawUid = useId();
  const uid = useMemo(() => rawUid.replace(/[^a-zA-Z0-9_-]/g, ''), [rawUid]);

  const geoPoints = useMemo(() => buildGeoPoints(properties), [properties]);
  const neighborhoodStats = useMemo(
    () => computeNeighborhoodStats(properties, filteredProperties),
    [properties, filteredProperties]
  );

  const latestPropsRef = useRef({
    geoPoints,
    neighborhoodStats,
    enabled,
    mode,
    opacity,
    isDark,
    activeNeighborhood,
    onHoverEstimate,
    onSelectNeighborhood,
    uid,
  });

  latestPropsRef.current = {
    geoPoints,
    neighborhoodStats,
    enabled,
    mode,
    opacity,
    isDark,
    activeNeighborhood,
    onHoverEstimate,
    onSelectNeighborhood,
    uid,
  };

  const overlayRef = useRef<google.maps.OverlayView | null>(null);

  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.OverlayView) {
      return;
    }

    if (!enabled) {
      if (overlayRef.current) {
        overlayRef.current.setMap(null);
        overlayRef.current = null;
      }
      return;
    }

    class D3HeatmapGoogleOverlay extends google.maps.OverlayView {
      private surfaceSvg: SVGSVGElement | null = null;
      private labelsSvg: SVGSVGElement | null = null;
      private mapListeners: google.maps.MapsEventListener[] = [];

      onAdd(): void {
        const panes = this.getPanes();
        if (!panes) return;

        const svgNS = 'http://www.w3.org/2000/svg';
        const surface = document.createElementNS(svgNS, 'svg');
        surface.style.position = 'absolute';
        surface.style.pointerEvents = 'none';
        surface.style.overflow = 'visible';
        surface.setAttribute('aria-hidden', 'true');

        const labels = document.createElementNS(svgNS, 'svg');
        labels.style.position = 'absolute';
        labels.style.pointerEvents = 'none';
        labels.style.overflow = 'visible';

        this.surfaceSvg = surface;
        this.labelsSvg = labels;

        panes.overlayLayer.appendChild(surface);
        panes.overlayMouseTarget.appendChild(labels);

        const parentMap = this.getMap();
        if (parentMap && 'addListener' in parentMap) {
          this.mapListeners.push(
            (parentMap as google.maps.Map).addListener('zoom_changed', () => {
              this.draw();
            }),
            (parentMap as google.maps.Map).addListener('idle', () => {
              this.draw();
            })
          );
        }
      }

      draw(): void {
        const projection = this.getProjection();
        const currentMap = this.getMap() as google.maps.Map | null;
        if (!projection || !currentMap || !this.surfaceSvg || !this.labelsSvg) {
          return;
        }

        const bounds = currentMap.getBounds();
        if (!bounds) return;

        const {
          geoPoints: pts,
          neighborhoodStats: stats,
          enabled: isEnabled,
          mode: currentMode,
          opacity: currentOpacity,
          isDark: darkTheme,
          activeNeighborhood: selectedHood,
          onSelectNeighborhood: handleSelectHood,
          uid: scopeId,
        } = latestPropsRef.current;

        const surfaceSel = d3.select(this.surfaceSvg);
        const labelsSel = d3.select(this.labelsSvg);

        if (!isEnabled || pts.length === 0) {
          surfaceSel.selectAll('*').remove();
          labelsSel.selectAll('*').remove();
          return;
        }

        const sw = projection.fromLatLngToDivPixel(bounds.getSouthWest());
        const ne = projection.fromLatLngToDivPixel(bounds.getNorthEast());
        if (!sw || !ne) return;

        const pad = 140;
        const rawLeft = Math.min(sw.x, ne.x);
        const rawTop = Math.min(ne.y, sw.y);
        const rawW = Math.min(Math.max(Math.abs(ne.x - sw.x), 240), 2600);
        const rawH = Math.min(Math.max(Math.abs(sw.y - ne.y), 240), 2600);

        const left = rawLeft - pad;
        const top = rawTop - pad;
        const width = rawW + pad * 2;
        const height = rawH + pad * 2;

        surfaceSel
          .style('left', `${left}px`)
          .style('top', `${top}px`)
          .attr('width', width)
          .attr('height', height)
          .attr('viewBox', `0 0 ${width} ${height}`);

        labelsSel
          .style('left', `${left}px`)
          .style('top', `${top}px`)
          .attr('width', width)
          .attr('height', height)
          .attr('viewBox', `0 0 ${width} ${height}`);

        surfaceSel.selectAll('*').remove();
        labelsSel.selectAll('*').remove();

        const projectedPts: ProjectedPoint[] = [];
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          const divPx = projection.fromLatLngToDivPixel(
            new google.maps.LatLng(p.lat, p.lng)
          );
          if (!divPx) continue;
          projectedPts.push({
            x: divPx.x - left,
            y: divPx.y - top,
            rent: p.rent,
          });
        }

        if (projectedPts.length === 0) return;

        const zoom = currentMap.getZoom() ?? 13;
        const metersPerPx =
          (156543.03392 * Math.cos((-1.2833 * Math.PI) / 180)) /
          Math.pow(2, zoom);
        const sigmaPx = Math.max(22, Math.min(185, 1150 / metersPerPx));
        const densityBandwidth = Math.max(18, Math.min(115, sigmaPx * 0.85));

        const defs = surfaceSel.append('defs');
        const blurId = `roomee-hm-blur-${scopeId}`;
        const clipOuterId = `roomee-hm-outer-${scopeId}`;
        const clipInnerId = `roomee-hm-inner-${scopeId}`;

        const blurFilter = defs
          .append('filter')
          .attr('id', blurId)
          .attr('x', '-25%')
          .attr('y', '-25%')
          .attr('width', '150%')
          .attr('height', '150%');
        blurFilter
          .append('feGaussianBlur')
          .attr('in', 'SourceGraphic')
          .attr('stdDeviation', zoom >= 14 ? 10 : 7);

        const densityContours = d3
          .contourDensity<ProjectedPoint>()
          .x((d) => d.x)
          .y((d) => d.y)
          .size([width, height])
          .cellSize(8)
          .bandwidth(densityBandwidth)
          .thresholds(8)(projectedPts);

        const pixelPath = d3.geoPath();

        if (currentMode === 'density') {
          const maxDensity = d3.max(densityContours, (c) => c.value) ?? 0.001;
          const densityColorScale = createDensityColorScale(maxDensity, darkTheme);

          const densityGroup = surfaceSel
            .append('g')
            .attr('opacity', currentOpacity * 0.85);

          densityGroup
            .selectAll('path.density-band')
            .data(densityContours)
            .enter()
            .append('path')
            .attr('class', 'density-band')
            .attr('d', (d) => pixelPath(d) || '')
            .attr('fill', (d) => densityColorScale(d.value))
            .attr('fill-opacity', (_d, idx) =>
              Math.min(0.48, 0.14 + idx * 0.045)
            )
            .attr('stroke', (d) => densityColorScale(d.value))
            .attr('stroke-width', 1)
            .attr('stroke-opacity', darkTheme ? 0.45 : 0.35);
        } else {
          // Affordability Mode: D3 IDW rent contours clipped by D3 density coverage rings
          if (densityContours.length > 0) {
            const outerPoly = densityContours[0];
            const innerIdx = Math.min(2, densityContours.length - 1);
            const innerPoly = densityContours[innerIdx];

            defs
              .append('clipPath')
              .attr('id', clipOuterId)
              .append('path')
              .attr('d', pixelPath(outerPoly) || '');

            defs
              .append('clipPath')
              .attr('id', clipInnerId)
              .append('path')
              .attr('d', pixelPath(innerPoly) || '');
          }

          const step = 12;
          const cols = Math.max(8, Math.ceil(width / step));
          const rows = Math.max(8, Math.ceil(height / step));
          const gridValues = new Array<number>(cols * rows);
          const twoSigmaSq = 2 * sigmaPx * sigmaPx;

          for (let j = 0; j < rows; j++) {
            const py = (j + 0.5) * step;
            for (let i = 0; i < cols; i++) {
              const px = (i + 0.5) * step;
              let wSum = 0;
              let rentSum = 0;
              for (let k = 0; k < projectedPts.length; k++) {
                const pt = projectedPts[k];
                const dx = px - pt.x;
                const dy = py - pt.y;
                const w = Math.exp(-(dx * dx + dy * dy) / twoSigmaSq) + 1e-6;
                wSum += w;
                rentSum += w * pt.rent;
              }
              gridValues[j * cols + i] = wSum > 0 ? rentSum / wSum : 0;
            }
          }

          const rentContours = d3
            .contours()
            .size([cols, rows])
            .smooth(true)
            .thresholds(RENT_CONTOUR_THRESHOLDS)(gridValues);

          const gridPath = d3.geoPath(d3.geoIdentity().scale(step));
          const rentScale = createRentColorScale();

          // Outer feathered halo envelope
          const outerGroup = surfaceSel
            .append('g')
            .attr(
              'clip-path',
              densityContours.length > 0 ? `url(#${clipOuterId})` : null
            )
            .attr('filter', `url(#${blurId})`)
            .attr('opacity', currentOpacity * 0.48);

          outerGroup
            .selectAll('path.rent-outer')
            .data(rentContours)
            .enter()
            .append('path')
            .attr('class', 'rent-outer')
            .attr('d', (d) => gridPath(d) || '')
            .attr('fill', (d) => rentScale(d.value))
            .attr('fill-opacity', 0.65);

          // Crisp inner affordability zone contours & isolines
          const innerGroup = surfaceSel
            .append('g')
            .attr(
              'clip-path',
              densityContours.length > 0 ? `url(#${clipInnerId})` : null
            )
            .attr('opacity', currentOpacity * 0.62);

          innerGroup
            .selectAll('path.rent-inner')
            .data(rentContours)
            .enter()
            .append('path')
            .attr('class', 'rent-inner')
            .attr('d', (d) => gridPath(d) || '')
            .attr('fill', (d) => rentScale(d.value))
            .attr('fill-opacity', 0.42)
            .attr('stroke', (d) => rentScale(d.value))
            .attr('stroke-width', 1.1)
            .attr('stroke-opacity', darkTheme ? 0.5 : 0.38);
        }

        // Render interactive neighborhood affordability markers cleanly synchronized in SVG
        if (zoom >= 11.2 && stats.length > 0) {
          const hoodNodes = stats
            .map((hood) => {
              const px = projection.fromLatLngToDivPixel(
                new google.maps.LatLng(hood.lat, hood.lng)
              );
              if (!px) return null;
              return {
                hood,
                x: px.x - left,
                y: px.y - top,
              };
            })
            .filter(
              (n): n is { hood: NeighborhoodAffordabilityStat; x: number; y: number } =>
                n !== null &&
                n.x >= 20 &&
                n.x <= width - 20 &&
                n.y >= 20 &&
                n.y <= height - 20
            );

          const labelGroups = labelsSel
            .selectAll('g.hood-zone-chip')
            .data(hoodNodes, (d: any) => d.hood.name)
            .enter()
            .append('g')
            .attr('class', 'hood-zone-chip')
            .attr('transform', (d) => `translate(${d.x}, ${d.y})`)
            .style('pointer-events', 'auto')
            .style('cursor', 'pointer')
            .on('click', (event: MouseEvent, d) => {
              event.stopPropagation();
              handleSelectHood?.(d.hood);
            });

          labelGroups.each(function (d) {
            const g = d3.select(this);
            const isSelected =
              Boolean(selectedHood) &&
              (d.hood.name.toLowerCase().includes(selectedHood!.toLowerCase()) ||
                selectedHood!.toLowerCase().includes(d.hood.name.toLowerCase()));

            const labelText = `${d.hood.name} · ${formatCompactKsh(
              d.hood.medianRent
            ).replace('KSh ', '')}`;
            const boxWidth = Math.max(84, labelText.length * 6.5 + 22);

            g.append('circle')
              .attr('r', isSelected ? 26 : 18)
              .attr('fill', d.hood.color)
              .attr('fill-opacity', isSelected ? 0.22 : 0.12)
              .attr('stroke', d.hood.color)
              .attr('stroke-width', isSelected ? 2 : 1.2)
              .attr('stroke-dasharray', isSelected ? 'none' : '3,3')
              .attr('stroke-opacity', 0.85);

            g.append('rect')
              .attr('x', -boxWidth / 2)
              .attr('y', -11)
              .attr('width', boxWidth)
              .attr('height', 20)
              .attr('rx', 6)
              .attr(
                'fill',
                isSelected
                  ? '#0F766E'
                  : darkTheme
                  ? 'rgba(15, 23, 42, 0.90)'
                  : 'rgba(255, 255, 255, 0.92)'
              )
              .attr(
                'stroke',
                isSelected
                  ? '#5EEAD4'
                  : darkTheme
                  ? 'rgba(148, 163, 184, 0.35)'
                  : 'rgba(15, 23, 42, 0.14)'
              )
              .attr('stroke-width', 1);

            g.append('circle')
              .attr('cx', -boxWidth / 2 + 9)
              .attr('cy', -1)
              .attr('r', 3.5)
              .attr('fill', isSelected ? '#5EEAD4' : d.hood.color);

            g.append('text')
              .attr('x', -boxWidth / 2 + 17)
              .attr('y', 2.5)
              .attr('font-size', '10px')
              .attr('font-weight', isSelected ? '700' : '600')
              .attr('font-family', 'system-ui, -apple-system, sans-serif')
              .attr(
                'fill',
                isSelected ? '#FFFFFF' : darkTheme ? '#F1F5F9' : '#0F172A'
              )
              .text(labelText);
          });
        }
      }

      onRemove(): void {
        this.mapListeners.forEach((l) => l.remove());
        this.mapListeners = [];
        if (this.surfaceSvg?.parentNode) {
          this.surfaceSvg.parentNode.removeChild(this.surfaceSvg);
        }
        if (this.labelsSvg?.parentNode) {
          this.labelsSvg.parentNode.removeChild(this.labelsSvg);
        }
        this.surfaceSvg = null;
        this.labelsSvg = null;
      }
    }

    const overlay = new D3HeatmapGoogleOverlay();
    overlay.setMap(map);
    overlayRef.current = overlay;

    return () => {
      overlay.setMap(null);
      if (overlayRef.current === overlay) {
        overlayRef.current = null;
      }
    };
  }, [map, enabled]);

  // Redraw overlay smoothly when data, theme, opacity, mode, or active neighborhood updates
  useEffect(() => {
    if (enabled && overlayRef.current) {
      overlayRef.current.draw();
    }
  }, [
    enabled,
    geoPoints,
    neighborhoodStats,
    mode,
    opacity,
    isDark,
    activeNeighborhood,
  ]);

  const onHoverEstimateRef = useRef(onHoverEstimate);
  onHoverEstimateRef.current = onHoverEstimate;
  const hasActiveHoverRef = useRef(false);

  // Track cursor hover over the Google Map to compute live local rental affordability estimate
  useEffect(() => {
    if (!map || !enabled) {
      if (hasActiveHoverRef.current) {
        hasActiveHoverRef.current = false;
        onHoverEstimateRef.current?.(null);
      }
      return;
    }

    let rafId: number | null = null;
    const moveListener = map.addListener(
      'mousemove',
      (event: google.maps.MapMouseEvent) => {
        const latLng = event.latLng;
        if (!latLng) return;
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          const { geoPoints: pts, neighborhoodStats: stats } =
            latestPropsRef.current;
          const zoom = map.getZoom() ?? 13;
          const sigmaKm = zoom >= 14 ? 0.75 : zoom <= 11.5 ? 2.1 : 1.25;
          const est = estimateLocalAffordability(
            latLng.lat(),
            latLng.lng(),
            pts,
            stats,
            sigmaKm
          );
          hasActiveHoverRef.current = true;
          onHoverEstimateRef.current?.(est);
        });
      }
    );

    const outListener = map.addListener('mouseout', () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (hasActiveHoverRef.current) {
        hasActiveHoverRef.current = false;
        onHoverEstimateRef.current?.(null);
      }
    });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      moveListener.remove();
      outListener.remove();
    };
  }, [map, enabled]);

  return null;
};
