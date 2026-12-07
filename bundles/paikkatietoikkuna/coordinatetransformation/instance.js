import React from 'react';
import { MAP, ID_PREFIX } from './constants';
import { coordinateToMarker } from './helper';
import { ViewHandler } from './handler/ViewHandler';
import { FlyoutView } from './view/FlyoutContent';
import { MenuItem } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItem';
import { MenuItemFlyout } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItemFlyout';
import { MenuItemActivationResult } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItemActivationResult';

const FLYOUT_ID = 'CoordinateTransformation';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';

Oskari.clazz.define('Oskari.coordinatetransformation.instance',
    function () {
        this.defaultConf.name = 'coordinatetransformation';
        this.loc = Oskari.getMsg.bind(null, 'coordinatetransformation');
        this.mapSelection = null;
        this.tempCoords = []; // {id, x, y, ?label?}
        this.sandbox = Oskari.getSandbox();
        this.handler = null;
        this.keepStateOnClose = false;
        this.flyout = null;
        this.mainNavigationService = null;
        this.menuItem = null;
    }, {
        __name: 'coordinatetransformation',
        getName: function () {
            return this.__name;
        },
        start: function () {
            const conf = this.getConfiguration();
            const sandbox = Oskari.getSandbox(conf.sandbox || 'sandbox');
            this.sandbox = sandbox;
            sandbox.register(this);
            if (conf.stateful === true) {
                sandbox.registerAsStateful(this.mediator.bundleId, this);
            }
            this.registerMenuItem();
            this.afterStart(sandbox);
        },
        afterStart: function (sandbox) {
            if (!this.mainNavigationService) {
                return;
            }
            Object.keys(this.eventHandlers)
                .forEach((eventName) => sandbox.registerForEventByName(this, eventName));
        },
        stop: function () {
            const sandbox = this.sandbox;
            const usingMainNavigation = !!this.mainNavigationService;
            const result = this.unregisterMenuItem();
            if (result !== MenuItemActivationResult.OK) {
                return result;
            }
            if (usingMainNavigation) {
                Object.keys(this.eventHandlers)
                    .forEach((eventName) => sandbox.unregisterFromEventByName(this, eventName));
            }
            sandbox.unregisterStateful(this.mediator.bundleId);
            sandbox.unregister(this);
            this.sandbox = null;
            this.started = false;
        },
        registerMenuItem: function () {
            this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
            if (!this.mainNavigationService) {
                Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
                return;
            }
            this.handler = new ViewHandler(this, this.loc, this.getConfiguration());
            this.handler.addStateListener(() => this.updateFlyout());
            this.flyout = new MenuItemFlyout({
                extension: this,
                service: this.mainNavigationService,
                id: FLYOUT_ID,
                onClose: () => this.menuItem?.onClose?.()
            });
            this.menuItem = this.createMenuItem();
            this.mainNavigationService.addMenuItem(this.menuItem);
        },
        unregisterMenuItem: function () {
            if (!this.mainNavigationService) {
                return MenuItemActivationResult.OK;
            }
            const result = this.mainNavigationService.removeMenuItem(this.menuItem.getMenuItemId());
            if (result !== MenuItemActivationResult.OK) {
                return result;
            }
            this.flyout.close();
            this.flyout = null;
            this.handler = null;
            this.menuItem = null;
            this.mainNavigationService = null;
            return result;
        },
        createMenuItem: function () {
            return new MenuItem({
                bundleId: this.mediator.bundleId,
                sortOrder: 85,
                name: this.getTitle(),
                tooltip: this.getDescription(),
                setActive: (isActive) => {
                    if (!isActive) {
                        const result = this.flyout.close();
                        this.onFlyoutClosed();
                        return result;
                    }
                    const result = this.flyout.open(this.getTitle(), (
                        <FlyoutView
                            state={this.handler.getState()}
                            controller={this.handler.getController()}/>
                    ));
                    if (result === MenuItemActivationResult.OK) {
                        this.sandbox.postRequestByName('DisableMapKeyboardMovementRequest');
                    }
                    return result;
                }
            });
        },
        onFlyoutClosed: function () {
            if (!this.keepStateOnClose) {
                this.handler?.onFlyoutClose();
            }
            this.sandbox.postRequestByName('EnableMapKeyboardMovementRequest');
        },
        updateFlyout: function () {
            this.flyout?.update(this.getTitle(), (
                <FlyoutView
                    state={this.handler.getState()}
                    controller={this.handler.getController()}/>
            ));
        },
        toggleFlyout: function (visible) {
            if (!this.mainNavigationService) {
                return;
            }
            this.keepStateOnClose = !visible;
            this.mainNavigationService.setActive(this.menuItem.getMenuItemId(), visible);
            this.keepStateOnClose = false;
        },
        setMapSelectionMode: function (mode) {
            const stopped = !mode;
            this.sandbox.postRequestByName('MapModulePlugin.GetFeatureInfoActivationRequest', [stopped]);
            if (stopped) {
                this.setMapCoordinates([]);
            }
            this.mapSelection = mode;
        },
        getMapCoordinates: function () {
            // remove id
            return this.tempCoords.map(({ x, y, z }) => ({ x, y, z }));
        },
        setMapCoordinates: function (coords) {
            // Remove previous
            this.tempCoords.forEach(({ id }) => this.sandbox.postRequestByName('MapModulePlugin.RemoveMarkersRequest', [id]));
            this.tempCoords = [];

            this.tempCoords = coords.map(coord => ({ ...coord, id: ID_PREFIX + Oskari.getSeq(this.getName()).nextVal() }));
            this.tempCoords.forEach(coord => {
                const marker = coordinateToMarker(coord);
                this.sandbox.postRequestByName('MapModulePlugin.AddMarkerRequest', [marker, coord.id]);
            });
        },
        eventHandlers: {
            'MapClickedEvent': function (event) {
                if (this.mapSelection !== MAP.ADD) {
                    return;
                }
                const { lon, lat } = event.getLonLat();
                // This assumes lon first (3067)
                const coord = {
                    x: parseInt(lon),
                    y: parseInt(lat),
                    z: 0,
                    id: ID_PREFIX + Oskari.getSeq(this.getName()).nextVal()
                };
                this.tempCoords.push(coord);
                const marker = coordinateToMarker(coord, true);
                this.sandbox.postRequestByName('MapModulePlugin.AddMarkerRequest', [marker, coord.id]);
            },
            'MarkerClickEvent': function (event) {
                if (this.mapSelection !== MAP.REMOVE) {
                    return;
                }
                const id = event.getID();
                if (!id.startsWith(ID_PREFIX)) {
                    return;
                }
                this.tempCoords = this.tempCoords.filter(coord => coord.id !== id);
                // TODO: add some check that we remove only own markers => id starts with prefix etc
                this.sandbox.postRequestByName('MapModulePlugin.RemoveMarkersRequest', [id]);
            }
        }
    }, {
        /**
         * @property {String[]} protocol
         * @static
         */
        extend: ['Oskari.userinterface.extension.DefaultExtension'],
        protocol: ['Oskari.bundle.BundleInstance', 'Oskari.mapframework.module.Module']
    });
