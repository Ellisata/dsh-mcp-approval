export let h
export let useCallback
export let useEffect
export let useMemo
export let useRef
export let useState

export function initRuntime(React) {
  h = React.createElement
  useCallback = React.useCallback
  useEffect = React.useEffect
  useMemo = React.useMemo
  useRef = React.useRef
  useState = React.useState
}
