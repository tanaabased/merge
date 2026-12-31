import { merge, mergeArrays } from '../index.js';
import type { Merge, MergeArrays } from '../index.js';

const mergeContract: Merge = merge;
const arrayContract: MergeArrays = mergeArrays;
const additive = mergeContract({ nested: { left: 1 } }, { nested: { right: 'ready' } });
additive.nested.left.toFixed();
additive.nested.right.toUpperCase();

const conflict = merge({ value: 1 }, { value: 'new' });
const value: number | string = conflict.value;
// @ts-expect-error Conflicting values must not collapse to never.
const impossible: never = conflict.value;
// @ts-expect-error A conflict cannot promise the original number methods.
conflict.value.toFixed();

const optionalSource: { value?: string; optional?: boolean } = {};
const optional = merge({ value: 1 }, optionalSource);
const optionalValue: number | string | undefined = optional.value;
const optionalProperty: boolean | undefined = optional.optional;
const empty = merge({ untouched: true }, [] as const);
empty.untouched.valueOf();
const ordered = merge({}, [{ first: 1 }, { second: 'two' }] as const);
ordered.first.toFixed();
ordered.second.toUpperCase();
const variableSources: { maybe: string }[] = [];
const variable = merge({ preserved: 1 }, variableSources);
variable.preserved.toFixed();
// @ts-expect-error A dynamically sized source list can be empty.
variable.maybe.toUpperCase();
arrayContract([1], ['two'], 'last')[0]?.toUpperCase();
arrayContract([1], ['two'], 'first')[0]?.toFixed();
type Ports = { ports: number[] };
const sources: Ports[] = [{ ports: [1] }, { ports: [2] }];
const fromList = merge({}, sources, 'aoa');
// @ts-expect-error Later sources can group arrays introduced by earlier sources.
const flatList: number[] | undefined = fromList.ports;
// @ts-expect-error Keyed fallback can also group source-only arrays.
const flatListFallback: number[] | undefined = merge({}, sources, ['merge:id', 'aoa']).ports;
const possibleGroups: (number | number[] | number[][])[] | undefined = fromList.ports;
const target: Ports = { ports: [] };
const first = merge(target, sources, 'aoa').ports[0];
// @ts-expect-error Empty targets can produce singleton groups that get wrapped again.
if (Array.isArray(first)) first[0]?.toFixed();
const firstFallback = merge({ ports: [] }, sources, ['merge:id', 'aoa']).ports?.[0];
// @ts-expect-error Keyed fallback can wrap singleton groups too.
if (Array.isArray(firstFallback)) firstFallback[0]?.toFixed();
const introduced = fromList.ports?.[0];
// @ts-expect-error Earlier sources can introduce empty arrays.
if (Array.isArray(introduced)) introduced[0]?.toFixed();
const nonempty = merge({ ports: [1] as [number] }, sources, 'aoa').ports[0];
if (Array.isArray(nonempty)) nonempty[0]?.toFixed();
const emptyListResult: typeof fromList = {};
const nestedSources: { service: Ports }[] = [];
const nestedPorts = merge({}, nestedSources, 'aoa').service?.ports;
// @ts-expect-error Nested arrays can also be introduced and grouped later.
const nestedFlat: number[] | undefined = nestedPorts;
const concatenated: number[] | undefined = merge({}, sources, 'concat').ports;
void [flatList, flatListFallback, possibleGroups, emptyListResult, nestedFlat, concatenated];

merge<Ports, Ports>({ ports: [1] }, { ports: [2] }, 'concat').ports[0]?.toFixed();
const grouped = merge({ ports: [1] }, { ports: [2] }, 'aoa');
const entries: (number | number[])[] = grouped.ports;
// @ts-expect-error Grouped entries can be arrays.
const flat: number[] = grouped.ports;
const fallback = merge({ nested: { ports: [1] } }, [{ nested: { ports: [2] } }] as const, [
  'merge:id',
  'aoa',
]);
// @ts-expect-error Keyed fallback can group primitive arrays.
const flatFallback: readonly number[] = fallback.nested.ports;
merge({ ports: [1] }, { ports: [2] }).ports[0]?.toFixed();
merge({ ports: [1] }, { ports: [2] }, 'concat').ports[0]?.toFixed();
merge({ ports: [1] }, { ports: [2] }, ['concat', 'aoa']).ports[0]?.toFixed();
void [value, impossible, optionalValue, optionalProperty, entries, flat, flatFallback];
