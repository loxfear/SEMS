// three r180's OutlineEffect (examples/jsm/effects/OutlineEffect.js, MIT), changed for the game:
// - lines are a width in the world (metres), not on the screen, so they keep their weight against the things they
//   outline at every zoom; between a least and a most width on the screen (minThickness, maxThickness: shares of
//   the screen's height), so far-off things keep a line and things right up at the camera don't get a fat one
// - the hull is pushed out along normals smoothed across hard corners (made the first time a geometry
//   is drawn), so a box's outline doesn't split open at its corners
// - instanced meshes are pushed out where each instance is (instanceMatrix), not at the mesh's own origin
import {
	BufferAttribute,
	BufferGeometry,
	BackSide,
	Color,
	ShaderMaterial,
	UniformsLib,
	UniformsUtils
} from 'three';

/**
 * An outline effect for toon shaders.
 *
 * Note that this class can only be used with {@link WebGLRenderer}.
 * When using {@link WebGPURenderer}, use {@link ToonOutlinePassNode}.
 *
 * ```js
 * const effect = new OutlineEffect( renderer );
 *
 * function render() {
 *
 * 	effect.render( scene, camera );
 *
 * }
 * ```
 *
 * @three_import import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
 */
class OutlineEffect {

	/**
	 * Constructs a new outline effect.
	 *
	 * @param {WebGLRenderer} renderer - The renderer.
	 * @param {OutlineEffect~Options} [parameters] - The configuration parameter.
	 */
	constructor( renderer, parameters = {} ) {

		this.enabled = true;

		const defaultThickness = parameters.defaultThickness !== undefined ? parameters.defaultThickness : 0.003;
		const minThickness = parameters.minThickness !== undefined ? parameters.minThickness : 0;
		const maxThickness = parameters.maxThickness !== undefined ? parameters.maxThickness : 1;
		const defaultColor = new Color().fromArray( parameters.defaultColor !== undefined ? parameters.defaultColor : [ 0, 0, 0 ] );
		const defaultAlpha = parameters.defaultAlpha !== undefined ? parameters.defaultAlpha : 1.0;
		const defaultKeepAlive = parameters.defaultKeepAlive !== undefined ? parameters.defaultKeepAlive : false;

		// object.material.uuid -> outlineMaterial or
		// object.material[ n ].uuid -> outlineMaterial
		// save at the outline material creation and release
		// if it's unused removeThresholdCount frames
		// unless keepAlive is true.
		const cache = {};

		const removeThresholdCount = 60;

		// outlineMaterial.uuid -> object.material or
		// outlineMaterial.uuid -> object.material[ n ]
		// save before render and release after render.
		const originalMaterials = {};

		// object.uuid -> originalOnBeforeRender
		// save before render and release after render.
		const originalOnBeforeRenders = {};

		//this.cache = cache;  // for debug

		const uniformsOutline = {
			outlineThickness: { value: defaultThickness },
			outlineMin: { value: minThickness },
			outlineMax: { value: maxThickness },
			outlineColor: { value: defaultColor },
			outlineAlpha: { value: defaultAlpha }
		};

		const vertexShader = [
			'#include <common>',
			'#include <uv_pars_vertex>',
			'#include <displacementmap_pars_vertex>',
			'#include <fog_pars_vertex>',
			'#include <morphtarget_pars_vertex>',
			'#include <skinning_pars_vertex>',
			'#include <logdepthbuf_pars_vertex>',
			'#include <clipping_planes_pars_vertex>',

			'uniform float outlineThickness;',
			'uniform float outlineMin;',
			'uniform float outlineMax;',

			// The hull is the shape blown up by the line's width in the world, along normals smoothed over its corners (so
			// they stay joined), drawn inside out. The width is in metres, kept between outlineMin and outlineMax of the
			// screen's height at that depth. Normals come in pointing inwards (it's drawn BackSide).
			'vec3 viewDir( vec3 n ) {',
			'	#ifdef USE_INSTANCING',
			'	mat3 im = mat3( instanceMatrix );',
			'	n = im * ( n / vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) ) );',
			'	#endif',
			'	return normalize( normalMatrix * n );',
			'}',
			'vec4 calculateOutline( vec4 pos, vec3 normal, vec4 skinned ) {',
			'	vec4 mv = vec4( skinned.xyz, 1.0 );',
			'	#ifdef USE_INSTANCING',
			'	mv = instanceMatrix * mv;',
			'	#endif',
			'	mv = modelViewMatrix * mv;',
			'	float f = projectionMatrix[ 1 ][ 1 ], w = max( - mv.z, 1e-3 );',
			'	float width = clamp( outlineThickness, outlineMin * w / f, outlineMax * w / f );',
			'	mv.xyz -= viewDir( normal ) * width;',
			'	return projectionMatrix * mv;',
			'}',

			'void main() {',

			'	#include <uv_vertex>',

			'	#include <beginnormal_vertex>',
			'	#include <morphnormal_vertex>',
			'	#include <skinbase_vertex>',
			'	#include <skinnormal_vertex>',

			'	#include <begin_vertex>',
			'	#include <morphtarget_vertex>',
			'	#include <skinning_vertex>',
			'	#include <displacementmap_vertex>',
			'	#include <project_vertex>',

			'	vec3 outlineNormal = - objectNormal;', // the outline material is always rendered with BackSide

			'	gl_Position = calculateOutline( gl_Position, outlineNormal, vec4( transformed, 1.0 ) );',

			'	#include <logdepthbuf_vertex>',
			'	#include <clipping_planes_vertex>',
			'	#include <fog_vertex>',

			'}',

		].join( '\n' );

		const fragmentShader = [

			'#include <common>',
			'#include <fog_pars_fragment>',
			'#include <logdepthbuf_pars_fragment>',
			'#include <clipping_planes_pars_fragment>',

			'uniform vec3 outlineColor;',
			'uniform float outlineAlpha;',

			'void main() {',

			'	#include <clipping_planes_fragment>',
			'	#include <logdepthbuf_fragment>',

			'	gl_FragColor = vec4( outlineColor, outlineAlpha );',

			'	#include <tonemapping_fragment>',
			'	#include <colorspace_fragment>',
			'	#include <fog_fragment>',
			'	#include <premultiplied_alpha_fragment>',

			'}'

		].join( '\n' );

		function createMaterial() {

			return new ShaderMaterial( {
				type: 'OutlineEffect',
				uniforms: UniformsUtils.merge( [
					UniformsLib[ 'fog' ],
					UniformsLib[ 'displacementmap' ],
					uniformsOutline
				] ),
				vertexShader: vertexShader,
				fragmentShader: fragmentShader,
				side: BackSide
			} );

		}

		function getOutlineMaterialFromCache( originalMaterial ) {

			let data = cache[ originalMaterial.uuid ];

			if ( data === undefined ) {

				data = {
					material: createMaterial(),
					used: true,
					keepAlive: defaultKeepAlive,
					count: 0
				};

				cache[ originalMaterial.uuid ] = data;

			}

			data.used = true;

			return data.material;

		}

		function getOutlineMaterial( originalMaterial ) {

			const outlineMaterial = getOutlineMaterialFromCache( originalMaterial );

			originalMaterials[ outlineMaterial.uuid ] = originalMaterial;

			updateOutlineMaterial( outlineMaterial, originalMaterial );

			return outlineMaterial;

		}

		// One normal per corner, the same for every vertex at that spot: the normals of the faces around it, each weighted
		// by its angle at that corner (so how a face is cut into triangles doesn't tilt it). A face turned more than 120°
		// from the vertex's own normal is left out (the other side of a thin sheet would cancel it).
		function smoothNormals( geometry ) {

			const pos = geometry.attributes.position, nrm = geometry.attributes.normal, n = pos.count;
			const done = smoothed.get( geometry );
			if ( done && done.outlineFrom === nrm && done.outlineVersion === nrm.version && done.attributes.position === pos && done.index === geometry.index ) return done; // (a person's outfit changes their index)
			const index = geometry.index, tris = index ? index.count : n;
			// a spot per distinct position
			const spotOf = new Int32Array( n ), spots = new Map();
			for ( let i = 0; i < n; i ++ ) {

				const k = Math.round( pos.getX( i ) * 1e4 ) + ',' + Math.round( pos.getY( i ) * 1e4 ) + ',' + Math.round( pos.getZ( i ) * 1e4 );
				let s = spots.get( k );
				if ( s === undefined ) spots.set( k, s = spots.size );
				spotOf[ i ] = s;

			}

			// each triangle's face normal and its angle at each corner, collected per spot
			const faces = new Array( spots.size );
			const v = [ 0, 0, 0 ], P = [ [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ];
			for ( let t = 0; t + 2 < tris; t += 3 ) {

				for ( let c = 0; c < 3; c ++ ) { const i = index ? index.getX( t + c ) : t + c; v[ c ] = i; P[ c ][ 0 ] = pos.getX( i ); P[ c ][ 1 ] = pos.getY( i ); P[ c ][ 2 ] = pos.getZ( i ); }
				const ax = P[ 1 ][ 0 ] - P[ 0 ][ 0 ], ay = P[ 1 ][ 1 ] - P[ 0 ][ 1 ], az = P[ 1 ][ 2 ] - P[ 0 ][ 2 ];
				const bx = P[ 2 ][ 0 ] - P[ 0 ][ 0 ], by = P[ 2 ][ 1 ] - P[ 0 ][ 1 ], bz = P[ 2 ][ 2 ] - P[ 0 ][ 2 ];
				let fx = ay * bz - az * by, fy = az * bx - ax * bz, fz = ax * by - ay * bx;
				const fl = Math.hypot( fx, fy, fz );
				if ( fl < 1e-12 ) continue; // (a sliver)
				fx /= fl; fy /= fl; fz /= fl;
				// (facing the way its vertices' normals say, whichever way round it was wound)
				let dx = 0, dy = 0, dz = 0;
				for ( let c = 0; c < 3; c ++ ) { dx += nrm.getX( v[ c ] ); dy += nrm.getY( v[ c ] ); dz += nrm.getZ( v[ c ] ); }
				if ( fx * dx + fy * dy + fz * dz < 0 ) { fx = - fx; fy = - fy; fz = - fz; }
				for ( let c = 0; c < 3; c ++ ) {

					const p = P[ c ], q = P[ ( c + 1 ) % 3 ], r = P[ ( c + 2 ) % 3 ];
					const ux = q[ 0 ] - p[ 0 ], uy = q[ 1 ] - p[ 1 ], uz = q[ 2 ] - p[ 2 ], wx = r[ 0 ] - p[ 0 ], wy = r[ 1 ] - p[ 1 ], wz = r[ 2 ] - p[ 2 ];
					const cos = ( ux * wx + uy * wy + uz * wz ) / ( Math.hypot( ux, uy, uz ) * Math.hypot( wx, wy, wz ) || 1 );
					const angle = Math.acos( Math.min( 1, Math.max( - 1, cos ) ) );
					( faces[ spotOf[ v[ c ] ] ] ||= [] ).push( fx, fy, fz, angle );

				}

			}

			const out = new Float32Array( n * 3 );
			for ( let i = 0; i < n; i ++ ) {

				const x = nrm.getX( i ), y = nrm.getY( i ), z = nrm.getZ( i ), f = faces[ spotOf[ i ] ];
				let sx = 0, sy = 0, sz = 0;
				if ( f ) for ( let k = 0; k < f.length; k += 4 ) {

					if ( x * f[ k ] + y * f[ k + 1 ] + z * f[ k + 2 ] < - 0.5 ) continue;
					// (two triangles of one square face each bring their own share of its corner's angle: together, the whole)
					sx += f[ k ] * f[ k + 3 ]; sy += f[ k + 1 ] * f[ k + 3 ]; sz += f[ k + 2 ] * f[ k + 3 ];

				}

				const l = Math.hypot( sx, sy, sz );
				if ( l > 1e-6 ) { out[ i * 3 ] = sx / l; out[ i * 3 + 1 ] = sy / l; out[ i * 3 + 2 ] = sz / l; }
				else { out[ i * 3 ] = x; out[ i * 3 + 1 ] = y; out[ i * 3 + 2 ] = z; }

			}

			// A twin of the geometry with these normals, sharing everything else. (A geometry of its own, not its normals
			// swapped in for a moment: three keeps what's bound for drawing per geometry, and wouldn't see the swap.)
			const twin = new BufferGeometry();
			for ( const name in geometry.attributes ) twin.setAttribute( name, geometry.attributes[ name ] );
			twin.setAttribute( 'normal', new BufferAttribute( out, 3 ) );
			twin.setIndex( geometry.index );
			twin.morphAttributes = geometry.morphAttributes; twin.morphTargetsRelative = geometry.morphTargetsRelative;
			twin.groups = geometry.groups; twin.drawRange = geometry.drawRange;
			twin.boundingSphere = geometry.boundingSphere; twin.boundingBox = geometry.boundingBox;
			twin.outlineFrom = nrm; twin.outlineVersion = nrm.version; // (which normals it was made from)
			// (never disposed: that would free the buffers it shares with the geometry too. Remade only when the geometry's
			// normals or outfit change, so what's left behind is small)
			smoothed.set( geometry, twin );
			return twin;

		}

		const swapped = new Map(); // object -> its own geometry, while the outline's drawn
		const smoothed = new WeakMap(); // geometry -> its twin with smoothed normals (not in userData: clones share that)

		function isCompatible( object ) {

			const geometry = object.geometry;
			const hasNormals = ( geometry !== undefined ) && ( geometry.attributes.normal !== undefined );

			return ( object.isMesh === true && object.material !== undefined && hasNormals === true );

		}

		function setOutlineMaterial( object ) {

			if ( isCompatible( object ) === false ) return;
			// drawn as its twin with smoothed normals (put back after: see renderOutline)
			swapped.set( object, object.geometry );
			object.geometry = smoothNormals( object.geometry );

			if ( Array.isArray( object.material ) ) {

				for ( let i = 0, il = object.material.length; i < il; i ++ ) {

					object.material[ i ] = getOutlineMaterial( object.material[ i ] );

				}

			} else {

				object.material = getOutlineMaterial( object.material );

			}

			originalOnBeforeRenders[ object.uuid ] = object.onBeforeRender;
			object.onBeforeRender = onBeforeRender;

		}

		function restoreOriginalMaterial( object ) {

			if ( isCompatible( object ) === false ) return;

			if ( Array.isArray( object.material ) ) {

				for ( let i = 0, il = object.material.length; i < il; i ++ ) {

					object.material[ i ] = originalMaterials[ object.material[ i ].uuid ];

				}

			} else {

				object.material = originalMaterials[ object.material.uuid ];

			}

			object.onBeforeRender = originalOnBeforeRenders[ object.uuid ];

		}

		function onBeforeRender( renderer, scene, camera, geometry, material ) {

			const originalMaterial = originalMaterials[ material.uuid ];

			// just in case
			if ( originalMaterial === undefined ) return;

			updateUniforms( material, originalMaterial );

		}

		function updateUniforms( material, originalMaterial ) {

			const outlineParameters = originalMaterial.userData.outlineParameters;

			material.uniforms.outlineAlpha.value = originalMaterial.opacity;

			if ( outlineParameters !== undefined ) {

				if ( outlineParameters.thickness !== undefined ) material.uniforms.outlineThickness.value = outlineParameters.thickness;
				if ( outlineParameters.color !== undefined ) material.uniforms.outlineColor.value.fromArray( outlineParameters.color );
				if ( outlineParameters.alpha !== undefined ) material.uniforms.outlineAlpha.value = outlineParameters.alpha;

			}

			if ( originalMaterial.displacementMap ) {

				material.uniforms.displacementMap.value = originalMaterial.displacementMap;
				material.uniforms.displacementScale.value = originalMaterial.displacementScale;
				material.uniforms.displacementBias.value = originalMaterial.displacementBias;

			}

		}

		function updateOutlineMaterial( material, originalMaterial ) {

			if ( material.name === 'invisible' ) return;

			const outlineParameters = originalMaterial.userData.outlineParameters;

			material.fog = originalMaterial.fog;
			material.toneMapped = originalMaterial.toneMapped;
			material.premultipliedAlpha = originalMaterial.premultipliedAlpha;
			material.displacementMap = originalMaterial.displacementMap;

			if ( outlineParameters !== undefined ) {

				if ( originalMaterial.visible === false ) {

					material.visible = false;

				} else {

					material.visible = ( outlineParameters.visible !== undefined ) ? outlineParameters.visible : true;

				}

				material.transparent = ( outlineParameters.alpha !== undefined && outlineParameters.alpha < 1.0 ) ? true : originalMaterial.transparent;

				if ( outlineParameters.keepAlive !== undefined ) cache[ originalMaterial.uuid ].keepAlive = outlineParameters.keepAlive;

			} else {

				material.transparent = originalMaterial.transparent;
				material.visible = originalMaterial.visible;

			}

			if ( originalMaterial.wireframe === true || originalMaterial.depthTest === false ) material.visible = false;

			if ( originalMaterial.clippingPlanes ) {

				material.clipping = true;

				material.clippingPlanes = originalMaterial.clippingPlanes;
				material.clipIntersection = originalMaterial.clipIntersection;
				material.clipShadows = originalMaterial.clipShadows;

			}

			material.version = originalMaterial.version; // update outline material if necessary

		}

		function cleanupCache() {

			let keys;

			// clear originalMaterials
			keys = Object.keys( originalMaterials );

			for ( let i = 0, il = keys.length; i < il; i ++ ) {

				originalMaterials[ keys[ i ] ] = undefined;

			}

			// clear originalOnBeforeRenders
			keys = Object.keys( originalOnBeforeRenders );

			for ( let i = 0, il = keys.length; i < il; i ++ ) {

				originalOnBeforeRenders[ keys[ i ] ] = undefined;

			}

			// remove unused outlineMaterial from cache
			keys = Object.keys( cache );

			for ( let i = 0, il = keys.length; i < il; i ++ ) {

				const key = keys[ i ];

				if ( cache[ key ].used === false ) {

					cache[ key ].count ++;

					if ( cache[ key ].keepAlive === false && cache[ key ].count > removeThresholdCount ) {

						delete cache[ key ];

					}

				} else {

					cache[ key ].used = false;
					cache[ key ].count = 0;

				}

			}

		}

		/**
		 * When using this effect, this method should be called instead of the
		 * default {@link WebGLRenderer#render}.
		 *
		 * @param {Object3D} scene - The scene to render.
		 * @param {Camera} camera - The camera.
		 */
		this.render = function ( scene, camera ) {

			if ( this.enabled === false ) {

				renderer.render( scene, camera );
				return;

			}

			const currentAutoClear = renderer.autoClear;
			renderer.autoClear = this.autoClear;

			renderer.render( scene, camera );

			renderer.autoClear = currentAutoClear;

			this.renderOutline( scene, camera );

		};

		/**
		 * This method can be used to render outlines in VR.
		 *
		 * ```js
		 * const effect = new OutlineEffect( renderer );
		 * let renderingOutline = false;
		 *
		 * scene.onAfterRender = function () {
		 *
		 * 	if ( renderingOutline ) return;
		 *
		 * 	renderingOutline = true;
		 * 	effect.renderOutline( scene, camera );
		 * 	renderingOutline = false;
		 * };
		 *
		 * function render() {
		 * 	renderer.render( scene, camera );
		 * }
		 * ```
		 *
		 * @param {Object3D} scene - The scene to render.
		 * @param {Camera} camera - The camera.
		 */
		this.renderOutline = function ( scene, camera ) {

			const currentAutoClear = renderer.autoClear;
			const currentSceneAutoUpdate = scene.matrixWorldAutoUpdate;
			const currentSceneBackground = scene.background;
			const currentShadowMapEnabled = renderer.shadowMap.enabled;

			scene.matrixWorldAutoUpdate = false;
			scene.background = null;
			renderer.autoClear = false;
			renderer.shadowMap.enabled = false;

			scene.traverse( setOutlineMaterial );

			renderer.render( scene, camera );

			scene.traverse( restoreOriginalMaterial );
			for ( const [ object, geometry ] of swapped ) object.geometry = geometry;
			swapped.clear();

			cleanupCache();

			scene.matrixWorldAutoUpdate = currentSceneAutoUpdate;
			scene.background = currentSceneBackground;
			renderer.autoClear = currentAutoClear;
			renderer.shadowMap.enabled = currentShadowMapEnabled;

		};

		/**
		 * Resizes the effect.
		 *
		 * @param {number} width - The width of the effect in logical pixels.
		 * @param {number} height - The height of the effect in logical pixels.
		 */
		this.setSize = function ( width, height ) {

			renderer.setSize( width, height );

		};

	}

}

/**
 * This type represents configuration settings of `OutlineEffect`.
 *
 * @typedef {Object} OutlineEffect~Options
 * @property {number} [defaultThickness=0.003] - The outline thickness.
 * @property {Array<number>} [defaultColor=[0,0,0]] - The outline color.
 * @property {number} [defaultAlpha=1] - The outline alpha value.
 * @property {boolean} [defaultKeepAlive=false] - Whether to keep alive cached internal materials or not.
 **/


export { OutlineEffect };
