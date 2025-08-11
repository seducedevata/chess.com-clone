import React from 'react';
import { render } from '@testing-library/react-native';
import PlayVsStockfishScreen from '../src/components/PlayVsStockfishScreen';

it('renders correctly', () => {
  const { getByText } = render(<PlayVsStockfishScreen onBack={() => {}} />);
  const titleElement = getByText(/Play vs Stockfish/i);
  expect(titleElement).toBeTruthy();
});
