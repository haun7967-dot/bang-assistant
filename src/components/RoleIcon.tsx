import React from 'react';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { RoleId } from '../core/roles';

interface RoleIconProps {
  roleId: RoleId;
  color: string;
  size?: number;
}

export function RoleIcon({ roleId, color, size = 64 }: RoleIconProps) {
  switch (roleId) {
    case 'sheriff':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <Polygon
            points="32,6 38.5,22.5 56,22.5 42,33 47.5,50 32,39.5 16.5,50 22,33 8,22.5 25.5,22.5"
            fill={color}
            fillOpacity={0.22}
            stroke={color}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Circle cx={32} cy={30} r={6} fill={color} />
        </Svg>
      );
    case 'deputy':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <Path
            d="M32 8L52 16V31C52 44 43.2 53.2 32 57C20.8 53.2 12 44 12 31V16L32 8Z"
            fill={color}
            fillOpacity={0.22}
            stroke={color}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Polygon
            points="32,20 35,27 42.5,27 36.5,31.5 38.8,39 32,34.5 25.2,39 27.5,31.5 21.5,27 29,27"
            fill={color}
          />
        </Svg>
      );
    case 'outlaw':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <Circle cx={32} cy={32} r={20} fill={color} fillOpacity={0.2} stroke={color} strokeWidth={3} />
          <Circle cx={32} cy={32} r={8} stroke={color} strokeWidth={3} />
          <Path
            d="M32 6V16M32 48V58M6 32H16M48 32H58"
            stroke={color}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'renegade':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <Path
            d="M12 22C18 14 27 14 32 22C37 14 46 14 52 22C54 34 45 48 32 54C19 48 10 34 12 22Z"
            fill={color}
            fillOpacity={0.22}
            stroke={color}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Circle cx={24} cy={31} r={3.5} fill={color} />
          <Circle cx={40} cy={31} r={3.5} fill={color} />
          <Path
            d="M24 41C27 44 37 44 40 41"
            stroke={color}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </Svg>
      );
  }
}
