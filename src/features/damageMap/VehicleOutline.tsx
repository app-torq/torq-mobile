import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Svg, {
  Circle,
  type CircleProps,
  Ellipse,
  type EllipseProps,
  G,
  Path,
  type PathProps,
  Rect,
  type RectProps,
} from 'react-native-svg';

import { colors, radius, spacing, touchTarget } from '@/theme';

import {
  type DamageMark,
  markKindColor,
  markKindLabel,
  type OutlineType,
  type OutlineView,
  outlineViewBox,
  pointFromTouch,
  resolveOutlineType,
  viewLabel,
} from './helpers';

const STROKE_COLOR = colors.textSecondary;
const GLASS_PROPS = { fill: STROKE_COLOR, fillOpacity: 0.08 } as const;
const DETAIL_PROPS = { strokeWidth: 1.5, strokeOpacity: 0.7 } as const;
const BASE_STROKE = {
  fill: 'none',
  stroke: STROKE_COLOR,
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function P(props: PathProps) {
  return <Path {...BASE_STROKE} {...props} />;
}

function R(props: RectProps) {
  return <Rect {...BASE_STROKE} {...props} />;
}

function C(props: CircleProps) {
  return <Circle {...BASE_STROKE} {...props} />;
}

function E(props: EllipseProps) {
  return <Ellipse {...BASE_STROKE} {...props} />;
}

function Mirror({ width, children }: { width: number; children: React.ReactNode }) {
  return (
    <G translateX={width} scaleX={-1}>
      {children}
    </G>
  );
}

function Pair({ width, children }: { width: number; children: React.ReactNode }) {
  return (
    <>
      {children}
      <Mirror width={width}>{children}</Mirror>
    </>
  );
}

function Ground({ y, from, to }: { y: number; from: number; to: number }) {
  return <P d={`M${from} ${y}H${to}`} strokeOpacity={0.3} />;
}

// ---- Car -----------------------------------------------------------------

function CarWheel({ cx }: { cx: number }) {
  return (
    <>
      <C cx={cx} cy={158} r={30} />
      <C cx={cx} cy={158} r={19} {...DETAIL_PROPS} />
      <C cx={cx} cy={158} r={5} {...DETAIL_PROPS} />
    </>
  );
}

function CarSide() {
  return (
    <>
      <Ground y={188} from={6} to={394} />
      <P d="M22 166L16 150Q12 128 20 118Q26 110 44 106L140 94L196 58Q250 50 300 56L352 92Q378 96 384 106L388 128Q390 150 384 166H351A36 36 0 1 0 281 166H127A36 36 0 1 0 57 166Z" />
      <P d="M156 92L202 63Q224 59 246 58V92Z" {...GLASS_PROPS} />
      <P d="M254 92V58Q280 58 296 61L336 92Z" {...GLASS_PROPS} />
      <P
        d="M150 96Q146 130 148 164M250 94V164M340 96Q346 116 343 130"
        {...DETAIL_PROPS}
      />
      <P d="M198 108H214M294 108H310" {...DETAIL_PROPS} />
      <P d="M158 92L150 82Q156 78 166 80L166 90" />
      <P d="M22 116L46 110L50 118L22 123Z" />
      <P d="M386 108L366 110L368 120L388 122" />
      <P d="M17 142L52 144M388 142L354 144" {...DETAIL_PROPS} />
      <CarWheel cx={92} />
      <CarWheel cx={316} />
    </>
  );
}

function CarTop() {
  return (
    <>
      <R x={62} y={16} width={60} height={9} rx={3} />
      <R x={62} y={175} width={60} height={9} rx={3} />
      <R x={286} y={16} width={60} height={9} rx={3} />
      <R x={286} y={175} width={60} height={9} rx={3} />
      <P d="M44 30Q22 34 16 70V130Q22 166 44 170Q200 180 362 174Q384 170 386 140V60Q384 30 362 26Q200 20 44 30Z" />
      <P d="M140 38L196 50V150L140 162Z" {...GLASS_PROPS} />
      <R x={196} y={50} width={100} height={100} rx={6} />
      <P d="M296 50L342 42V158L296 150Z" {...GLASS_PROPS} />
      <P
        d="M42 60Q90 52 140 50M42 140Q90 148 140 150M362 46Q374 100 362 154"
        {...DETAIL_PROPS}
      />
      <P d="M150 32L146 14H162L166 31M150 168L146 186H162L166 169" />
      <P d="M24 52Q30 38 50 34M24 148Q30 162 50 166" {...DETAIL_PROPS} />
      <P d="M382 50Q378 36 366 32M382 150Q378 164 366 168" {...DETAIL_PROPS} />
    </>
  );
}

function CarEnd({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Ground y={172} from={4} to={196} />
      <R x={24} y={150} width={26} height={22} rx={3} />
      <R x={150} y={150} width={26} height={22} rx={3} />
      <P d="M18 150L14 110Q14 96 26 92H174Q186 96 186 110L182 150Z" />
      <P d="M30 92L48 40Q100 32 152 40L170 92" />
      <Pair width={200}>
        <P d="M32 82L12 80Q8 86 12 92L28 92" />
      </Pair>
      {children}
    </>
  );
}

function CarFront() {
  return (
    <CarEnd>
      <P d="M38 88L54 45Q100 38 146 45L162 88Z" {...GLASS_PROPS} />
      <Pair width={200}>
        <P d="M22 104L60 106L58 118L24 115Z" />
      </Pair>
      <R x={70} y={104} width={60} height={16} rx={4} />
      <R x={80} y={126} width={40} height={10} rx={1.5} {...DETAIL_PROPS} />
      <P d="M28 142H172" {...DETAIL_PROPS} />
    </CarEnd>
  );
}

function CarRear() {
  return (
    <CarEnd>
      <P d="M44 88L58 48Q100 42 142 48L156 88Z" {...GLASS_PROPS} />
      <Pair width={200}>
        <P d="M17 100L52 102L50 114L19 112Z" />
      </Pair>
      <P d="M56 96V124H144V96" {...DETAIL_PROPS} />
      <R x={76} y={110} width={48} height={12} rx={1.5} />
      <P d="M18 134H182" {...DETAIL_PROPS} />
      <E cx={152} cy={147} rx={7} ry={3} {...DETAIL_PROPS} />
    </CarEnd>
  );
}

// ---- Van -----------------------------------------------------------------

function VanWheel({ cx }: { cx: number }) {
  return (
    <>
      <C cx={cx} cy={180} r={28} />
      <C cx={cx} cy={180} r={17} {...DETAIL_PROPS} />
      <C cx={cx} cy={180} r={5} {...DETAIL_PROPS} />
    </>
  );
}

function VanSide({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Ground y={208} from={6} to={434} />
      <P d="M14 178L10 158Q8 138 14 124Q18 112 32 106L78 90L122 26Q130 13 146 13L416 12Q428 12 429 24L432 150V178H386A34 34 0 0 0 318 178H116A34 34 0 0 0 48 178Z" />
      <P d="M118 88V62L136 36Q139 32 145 32H172V88Z" {...GLASS_PROPS} />
      <P d="M94 94V138Q114 146 120 170H180V22" {...DETAIL_PROPS} />
      <P d="M158 104H172" {...DETAIL_PROPS} />
      <R x={99} y={64} width={12} height={26} rx={4} />
      <P d="M16 121L46 107L54 113Q42 127 14 131Z" />
      <P d="M430 96H422V142H431.5" />
      <P d="M10 154L48 156M390 156H432" {...DETAIL_PROPS} />
      <VanWheel cx={82} />
      <VanWheel cx={352} />
      {children}
    </>
  );
}

function VanLeft() {
  return (
    <VanSide>
      <R x={192} y={32} width={104} height={56} rx={6} {...DETAIL_PROPS} />
      <R x={308} y={32} width={106} height={56} rx={6} {...DETAIL_PROPS} />
      <P d="M302 22V144M188 104H414M126 158H312" {...DETAIL_PROPS} />
      <R x={190} y={114} width={18} height={18} rx={3} />
    </VanSide>
  );
}

function VanRight() {
  return (
    <Mirror width={440}>
      <VanSide>
        <G testID="damage-map-van-sliding-door">
          <P d="M186 24H296V170H186Z" />
          <P d="M196 104H212" />
          <R x={296} y={98} width={118} height={6} rx={2} />
        </G>
        <R x={198} y={34} width={86} height={54} rx={6} {...DETAIL_PROPS} />
        <R x={308} y={32} width={106} height={56} rx={6} {...DETAIL_PROPS} />
        <P d="M186 158H296" {...DETAIL_PROPS} />
      </VanSide>
    </Mirror>
  );
}

function VanTop() {
  return (
    <>
      <R x={56} y={13} width={52} height={8} rx={3} />
      <R x={56} y={179} width={52} height={8} rx={3} />
      <R x={326} y={11} width={52} height={8} rx={3} />
      <R x={326} y={181} width={52} height={8} rx={3} />
      <P d="M110 22L40 30Q14 36 10 68V132Q14 164 40 170L110 178H422Q432 178 432 168V32Q432 22 422 22Z" />
      <P d="M80 36Q68 100 80 164L128 154Q120 100 128 46Z" {...GLASS_PROPS} />
      <P d="M138 32H416Q422 32 422 38V162Q422 168 416 168H138Q126 100 138 32Z" />
      <P
        d="M180 44V156M224 44V156M268 44V156M312 44V156M356 44V156M400 44V156"
        {...DETAIL_PROPS}
      />
      <P
        d="M20 66Q44 56 72 54M20 134Q44 144 72 146M422 100H432"
        {...DETAIL_PROPS}
      />
      <P d="M118 22L113 5H126L131 22M118 178L113 195H126L131 178" />
      <P d="M17 58Q24 42 46 37M17 142Q24 158 46 163" {...DETAIL_PROPS} />
    </>
  );
}

function VanEnd({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Ground y={220} from={4} to={196} />
      <R x={28} y={196} width={24} height={24} rx={3} />
      <R x={148} y={196} width={24} height={24} rx={3} />
      <P d="M20 196Q16 160 18 124L28 34Q30 18 46 17Q100 13 154 17Q170 18 172 34L182 124Q184 160 180 196Z" />
      <Pair width={200}>
        <R x={3} y={76} width={12} height={32} rx={4} />
        <P d="M15 98H20.5" />
      </Pair>
      {children}
    </>
  );
}

function VanFront() {
  return (
    <VanEnd>
      <P d="M31 104L42 40Q100 33 158 40L169 104Q100 114 31 104Z" {...GLASS_PROPS} />
      <P d="M32 114Q38 130 60 140H140Q162 130 168 114" {...DETAIL_PROPS} />
      <Pair width={200}>
        <P d="M22 126L52 142L50 158L21 150Z" />
      </Pair>
      <R x={62} y={146} width={76} height={18} rx={4} />
      <P d="M19 172H181" {...DETAIL_PROPS} />
      <R x={78} y={178} width={44} height={11} rx={1.5} {...DETAIL_PROPS} />
    </VanEnd>
  );
}

function VanRear() {
  return (
    <VanEnd>
      <P d="M41 30H159L166 100V176H34V100Z" />
      <P d="M100 30V176" />
      <Pair width={200}>
        <P d="M50 42H91V88H46Z" {...GLASS_PROPS} />
        <P d="M36 78H43M34 156H41" {...DETAIL_PROPS} />
        <R x={22} y={106} width={8} height={48} rx={1.5} />
      </Pair>
      <P d="M107 108V124" />
      <R x={46} y={126} width={42} height={12} rx={1.5} {...DETAIL_PROPS} />
      <P d="M19 182H181" {...DETAIL_PROPS} />
    </VanEnd>
  );
}

// ---- Motorcycle ----------------------------------------------------------

function BikeWheel({ cx }: { cx: number }) {
  return (
    <>
      <C cx={cx} cy={176} r={52} />
      <C cx={cx} cy={176} r={40} {...DETAIL_PROPS} />
      <C cx={cx} cy={176} r={7} {...DETAIL_PROPS} />
    </>
  );
}

function MotorcycleSide() {
  return (
    <>
      <Ground y={228} from={6} to={394} />
      <BikeWheel cx={74} />
      <BikeWheel cx={326} />
      <P d="M70 176L122 64M80 178L132 68" />
      <P d="M24 147A58 58 0 0 1 118 139" />
      <C cx={106} cy={76} r={11} {...GLASS_PROPS} />
      <P d="M126 64L136 46L156 42" />
      <P d="M135 48L130 26" {...DETAIL_PROPS} />
      <E cx={128} cy={20} rx={10} ry={6} />
      <P d="M130 76Q146 58 188 58Q230 58 248 82L238 102H150Z" />
      <P d="M246 84Q272 92 300 88L352 78Q362 76 366 84" />
      <P d="M240 102H300L366 84L382 84Q388 90 380 96L318 114" />
      <R x={372} y={87} width={10} height={6} rx={2} rotation={-12} originX={377} originY={90} />
      <P d="M150 104H236L244 150L218 178H168L146 146Z" />
      <P d="M156 118H232M154 130H236M160 142H238" {...DETAIL_PROPS} />
      <P d="M238 156L326 170V182L238 168Z" />
      <P d="M248 104L286 160" {...DETAIL_PROPS} />
      <P d="M176 178Q186 198 222 198L290 194" />
      <P d="M288 186L350 172L356 186L294 202Z" />
      <P d="M222 172H246" />
      <P d="M297 126A58 58 0 0 1 381 156" {...DETAIL_PROPS} />
    </>
  );
}

function MotorcycleTop() {
  return (
    <>
      <E cx={66} cy={70} rx={46} ry={9} />
      <P d="M344 58.7A52 12 0 0 1 344 81.3" />
      <P d="M96 62H122M96 78H122" {...DETAIL_PROPS} />
      <P d="M114 56Q102 70 114 84" />
      <P d="M134 16Q120 70 134 124" />
      <R x={128} y={4} width={12} height={14} rx={4} />
      <R x={128} y={122} width={12} height={14} rx={4} />
      <P d="M130 30L150 20M130 110L150 120" {...DETAIL_PROPS} />
      <E cx={156} cy={16} rx={8} ry={5} />
      <E cx={156} cy={124} rx={8} ry={5} />
      <P d="M150 50Q200 38 244 52L252 70L244 88Q200 102 150 90Q140 70 150 50Z" />
      <P d="M248 58Q290 56 330 62Q350 70 330 78Q290 84 248 82Z" />
      <P d="M334 63L370 66Q376 70 370 74L334 77" />
      <P d="M262 46L352 40L356 48L264 54Z" />
    </>
  );
}

function MotorcycleBars() {
  return (
    <>
      <P d="M14 60Q70 74 126 60" />
      <Pair width={140}>
        <R x={4} y={54} width={16} height={10} rx={4} />
        <P d="M34 63L24 32" {...DETAIL_PROPS} />
        <E cx={22} cy={25} rx={12} ry={7} />
      </Pair>
    </>
  );
}

function MotorcycleFront() {
  return (
    <>
      <Ground y={232} from={4} to={136} />
      <Pair width={140}>
        <P d="M48 112L30 122L28 168L50 182" {...DETAIL_PROPS} />
        <P d="M14 188H36" />
      </Pair>
      <R x={59} y={130} width={22} height={102} rx={11} />
      <P d="M56 150L57 132Q70 124 83 132L84 150" />
      <R x={45} y={70} width={9} height={84} rx={3} />
      <R x={86} y={70} width={9} height={84} rx={3} />
      <P d="M50 68L56 44Q70 40 84 44L90 68" {...GLASS_PROPS} />
      <C cx={70} cy={88} r={14} {...GLASS_PROPS} />
      <Pair width={140}>
        <R x={26} y={88} width={12} height={7} rx={3} />
        <P d="M38 91H45" {...DETAIL_PROPS} />
      </Pair>
      <MotorcycleBars />
    </>
  );
}

function MotorcycleRear() {
  return (
    <>
      <Ground y={232} from={4} to={136} />
      <Pair width={140}>
        <P d="M54 190L42 150" />
        <P d="M14 176H36" />
      </Pair>
      <R x={56} y={146} width={28} height={86} rx={13} />
      <P d="M44 96Q70 82 96 96" {...DETAIL_PROPS} />
      <P d="M38 112L44 96Q70 88 96 96L102 112Q70 124 38 112Z" />
      <R x={58} y={100} width={24} height={8} rx={3} {...GLASS_PROPS} />
      <R x={52} y={124} width={36} height={22} rx={2} />
      <Pair width={140}>
        <R x={24} y={112} width={12} height={7} rx={3} />
      </Pair>
      <R x={100} y={156} width={22} height={30} rx={9} />
      <C cx={111} cy={171} r={5} {...DETAIL_PROPS} />
      <MotorcycleBars />
    </>
  );
}

function outlineShapes(type: OutlineType, view: OutlineView): React.ReactNode {
  if (type === 'motorcycle') {
    switch (view) {
      case 'top':
        return <MotorcycleTop />;
      case 'left':
        return <MotorcycleSide />;
      case 'right':
        return (
          <Mirror width={400}>
            <MotorcycleSide />
          </Mirror>
        );
      case 'front':
        return <MotorcycleFront />;
      case 'rear':
        return <MotorcycleRear />;
    }
  }
  if (type === 'van') {
    switch (view) {
      case 'top':
        return <VanTop />;
      case 'left':
        return <VanLeft />;
      case 'right':
        return <VanRight />;
      case 'front':
        return <VanFront />;
      case 'rear':
        return <VanRear />;
    }
  }
  switch (view) {
    case 'top':
      return <CarTop />;
    case 'left':
      return <CarSide />;
    case 'right':
      return (
        <Mirror width={400}>
          <CarSide />
        </Mirror>
      );
    case 'front':
      return <CarFront />;
    case 'rear':
      return <CarRear />;
  }
}

/**
 * Distinct colour and shape per mark kind so kinds stay distinguishable
 * for colour-blind users. Unknown future kinds render as a neutral dot.
 */
export function MarkSymbol({ kind, size = 22 }: { kind: string; size?: number }) {
  const fill = markKindColor(kind);
  return (
    <Svg viewBox="0 0 20 20" width={size} height={size}>
      {kind === 'damage' ? (
        <>
          <Path
            d="M10 1.5 18.5 10 10 18.5 1.5 10Z"
            fill={fill}
            stroke={colors.bg}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <Path
            d="M7 7l6 6M13 7l-6 6"
            stroke="#ffffff"
            strokeWidth={2}
            strokeLinecap="round"
          />
        </>
      ) : kind === 'rust' ? (
        <Circle
          cx={10}
          cy={10}
          r={7.5}
          fill={fill}
          stroke={colors.bg}
          strokeWidth={1.5}
        />
      ) : kind === 'leak' ? (
        <Path
          d="M10 1.5C10 1.5 3.75 9 3.75 12.75a6.25 6.25 0 0 0 12.5 0C16.25 9 10 1.5 10 1.5Z"
          fill={fill}
          stroke={colors.bg}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      ) : (
        <Rect
          x={3}
          y={3}
          width={14}
          height={14}
          rx={3}
          fill={fill}
          stroke={colors.bg}
          strokeWidth={1.5}
        />
      )}
    </Svg>
  );
}

const PIN_TARGET = touchTarget.min; // 48 dp minimum touch target

export interface InteractiveDamageOutlineProps {
  vehicleType: string | null | undefined;
  view: OutlineView;
  marks: readonly DamageMark[];
  selectedMarkId?: number | null;
  canTap: boolean;
  highlightStage?: boolean;
  onTapOutline: (point: { x: number; y: number }) => void;
  onSelectMark: (mark: DamageMark) => void;
}

export function InteractiveDamageOutline({
  vehicleType,
  view,
  marks,
  selectedMarkId,
  canTap,
  highlightStage = false,
  onTapOutline,
  onSelectMark,
}: InteractiveDamageOutlineProps) {
  const { t } = useTranslation();
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });

  const outlineType = resolveOutlineType(vehicleType);
  const viewBox = outlineViewBox(vehicleType, view);
  const isTall = viewBox.height > viewBox.width;
  const aspectRatio = viewBox.width / viewBox.height;

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setStageSize({ width, height });
    }
  };

  const handlePress = (event: GestureResponderEvent) => {
    if (!canTap) return;
    const { locationX, locationY } = event.nativeEvent;
    const width = stageSize.width || viewBox.width;
    const height = stageSize.height || viewBox.height;
    const point = pointFromTouch(locationX, locationY, width, height);
    if (point) {
      onTapOutline(point);
    }
  };

  const outlineAccessibilityLabel = t('damageMap.outline', {
    view: viewLabel(view, t),
  });

  return (
    <View style={[styles.frame, highlightStage && styles.frameHighlight]}>
      <View
        onLayout={handleLayout}
        style={[
          styles.stage,
          isTall ? styles.stageTall : styles.stageWide,
          { aspectRatio },
        ]}
        testID={`damage-map-outline-${outlineType}-${view}`}
      >
        <Svg
          viewBox={`0 0 ${viewBox.width} ${viewBox.height}`}
          width="100%"
          height="100%"
          pointerEvents="none"
        >
          {outlineShapes(outlineType, view)}
        </Svg>

        <Pressable
          accessibilityRole={canTap ? 'button' : 'image'}
          accessibilityLabel={outlineAccessibilityLabel}
          disabled={!canTap}
          onPress={handlePress}
          style={StyleSheet.absoluteFill}
          testID="damage-map-outline-pressable"
        />

        {marks.map((mark) => {
          const kindText = markKindLabel(mark.kind, t);
          const baseLabel = mark.note.trim()
            ? t('damageMap.markLabel', { kind: kindText, note: mark.note.trim() })
            : kindText;
          const label = mark.fixed
            ? t('damageMap.markLabelFixed', { label: baseLabel })
            : baseLabel;
          const isSelected = selectedMarkId === mark.id;

          return (
            <Pressable
              key={mark.id}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => onSelectMark(mark)}
              style={({ pressed }) => [
                styles.pinTarget,
                {
                  left: `${mark.x * 100}%`,
                  top: `${mark.y * 100}%`,
                },
                mark.fixed && styles.pinFixed,
                (isSelected || pressed) && styles.pinActive,
              ]}
              testID={`damage-map-pin-${mark.id}`}
            >
              <View style={[styles.pinRing, isSelected && styles.pinRingSelected]}>
                <MarkSymbol kind={mark.kind} size={22} />
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameHighlight: {
    borderColor: colors.accent,
  },
  stage: {
    position: 'relative',
  },
  stageWide: {
    width: '100%',
  },
  stageTall: {
    height: 260,
    maxWidth: '100%',
  },
  pinTarget: {
    position: 'absolute',
    width: PIN_TARGET,
    height: PIN_TARGET,
    marginLeft: -(PIN_TARGET / 2),
    marginTop: -(PIN_TARGET / 2),
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinFixed: {
    opacity: 0.45,
  },
  pinActive: {
    transform: [{ scale: 1.12 }],
  },
  pinRing: {
    borderRadius: radius.full,
    padding: 3,
  },
  pinRingSelected: {
    borderWidth: 2,
    borderColor: colors.accent,
    backgroundColor: 'rgba(14, 165, 233, 0.18)',
  },
});
