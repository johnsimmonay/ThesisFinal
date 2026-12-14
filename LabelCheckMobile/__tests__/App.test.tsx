/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.mock('../src/services/api', () => {
  const actual = jest.requireActual('../src/services/api');
  return {
    ...actual,
    pingServer: jest.fn().mockResolvedValue(true),
    storage: { ...actual.storage, getAuthData: jest.fn().mockResolvedValue({ token: null, userData: null }) },
  };
});

test('renders the sign-in screen when nobody is signed in', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  expect(JSON.stringify(tree!.toJSON())).toContain('Continue as Guest');
});
