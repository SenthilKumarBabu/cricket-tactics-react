import { useState, useCallback, useRef } from 'react';

export const useShop = () => {
  const [sparks, setSparks] = useState(0);
  const [inventory, setInventory] = useState([null, null]); // max 2 slots
  const [lockoutBalls, setLockoutBalls] = useState(0); // can't use powerups while > 0
  const [bankerBalls, setBankerBalls] = useState(0); // reactive count for UI
  const bankerBallsRef = useRef(0);  // earn ×2 sparks while > 0
  const exhaustBallsRef = useRef(0); // earn 0 sparks while > 0

  // Synchronous getter for banker balls remaining (used in callbacks before state update)
  const getBankerBalls = useCallback(() => bankerBallsRef.current, []);

  // Called after each ball resolves — returns amount earned
  const earnSpark = useCallback(() => {
    // Decrement lockout
    setLockoutBalls(prev => Math.max(0, prev - 1));

    if (exhaustBallsRef.current > 0) {
      exhaustBallsRef.current--;
      return 0;
    }
    const amount = bankerBallsRef.current > 0 ? 2 : 1;
    if (bankerBallsRef.current > 0) {
      bankerBallsRef.current--;
      setBankerBalls(bankerBallsRef.current);
    }
    setSparks(prev => prev + amount);
    return amount;
  }, []);

  // Buy a powerup and place in first empty inventory slot
  // Returns true if successful
  const buy = useCallback((powerup, currentSparks, currentInventory) => {
    if (currentSparks < powerup.cost) return false;
    const emptySlot = currentInventory.findIndex(s => s === null);
    if (emptySlot === -1) return false;

    setSparks(s => s - powerup.cost);
    setInventory(inv => {
      const newInv = [...inv];
      newInv[emptySlot] = powerup;
      return newInv;
    });
    return true;
  }, []);

  // Activate (consume) a powerup from the given slot — returns the powerup or null
  const activate = useCallback((slotIndex, currentInventory) => {
    const powerup = currentInventory[slotIndex];
    if (!powerup) return null;
    setInventory(inv => {
      const newInv = [...inv];
      newInv[slotIndex] = null;
      return newInv;
    });
    return powerup;
  }, []);

  // Apply banker buff (called when banker powerup is activated)
  const applyBanker = useCallback((balls) => {
    bankerBallsRef.current += balls;
    setBankerBalls(bankerBallsRef.current);
  }, []);

  // Apply opponent's Lockout effect against this player
  const applyLockout = useCallback((balls) => {
    setLockoutBalls(prev => prev + balls);
  }, []);

  // Apply opponent's Exhaust effect against this player
  const applyExhaust = useCallback((balls) => {
    exhaustBallsRef.current += balls;
  }, []);

  // Deduct sparks from this player (Spark Tax)
  const stealSparks = useCallback((amount) => {
    setSparks(prev => Math.max(0, prev - amount));
  }, []);

  // Gain bonus sparks (Six Sense / Wicket Sense trigger)
  const gainSparks = useCallback((amount) => {
    setSparks(prev => prev + amount);
  }, []);

  const reset = useCallback(() => {
    setSparks(0);
    setInventory([null, null]);
    setLockoutBalls(0);
    bankerBallsRef.current = 0;
    setBankerBalls(0);
    exhaustBallsRef.current = 0;
  }, []);

  return {
    sparks,
    inventory,
    lockoutBalls,
    bankerBalls,
    getBankerBalls,
    earnSpark,
    buy,
    activate,
    applyBanker,
    applyLockout,
    applyExhaust,
    stealSparks,
    gainSparks,
    reset,
  };
};
