// three r180's OutlineEffect (examples/jsm/effects/OutlineEffect.js, MIT), changed for the game:
// - lines are a width in the world (metres), not on the screen, so they keep their weight against the things they
//   outline at every zoom; between a least and a most width on the screen (minThickness, maxThickness: shares of
//   the screen's height), so far-off things keep a line and things right up at the camera don't get a fat one
// - the hull is pushed out along normals smoothed across hard corners (made the first time a geometry
//   is drawn), so a box's outline doesn't split open at its corners; a material can say not to
//   (userData.outlineParameters.smooth = false)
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
		// An attribute's xyz as one flat array (its own, when it's already that)
		function flat( attr ) {

			if ( ! attr.isInterleavedBufferAttribute && attr.itemSize === 3 && ! attr.normalized && attr.array instanceof Float32Array ) return attr.array;
			const a = new Float32Array( attr.count * 3 );
			for ( let i = 0; i < attr.count; i ++ ) { a[ i * 3 ] = attr.getX( i ); a[ i * 3 + 1 ] = attr.getY( i ); a[ i * 3 + 2 ] = attr.getZ( i ); }
			return a;

		}

		const angle = ( cos ) => Math.acos( cos > 1 ? 1 : cos < - 1 ? - 1 : cos );

		function smoothNormals( geometry ) {

			const pos = geometry.attributes.position, nrm = geometry.attributes.normal, n = pos.count;
			const done = smoothed.get( geometry );
			if ( done && done.outlineFrom === nrm && done.outlineVersion === nrm.version && done.attributes.position === pos && done.index === geometry.index ) return done; // (a person's outfit changes their index)
			const index = geometry.index, idx = index ? index.array : null, tris = index ? index.count : n;
			const P = flat( pos ), N = flat( nrm );

			// A spot per distinct position (to 0.1 mm): a hash table of the rounded positions, in plain typed arrays
			const spotOf = new Int32Array( n ), spotQ = new Int32Array( n * 3 );
			let size = 16; while ( size < n * 2 ) size <<= 1;
			const table = new Int32Array( size ).fill( - 1 ), mask = size - 1;
			let spots = 0;
			for ( let i = 0; i < n; i ++ ) {

				const qx = Math.round( P[ i * 3 ] * 1e4 ), qy = Math.round( P[ i * 3 + 1 ] * 1e4 ), qz = Math.round( P[ i * 3 + 2 ] * 1e4 );
				let h = ( Math.imul( qx, 73856093 ) ^ Math.imul( qy, 19349663 ) ^ Math.imul( qz, 83492791 ) ) & mask, s;
				while ( ( s = table[ h ] ) !== - 1 && ( spotQ[ s * 3 ] !== qx || spotQ[ s * 3 + 1 ] !== qy || spotQ[ s * 3 + 2 ] !== qz ) ) h = ( h + 1 ) & mask;
				if ( s === - 1 ) { s = table[ h ] = spots ++; spotQ[ s * 3 ] = qx; spotQ[ s * 3 + 1 ] = qy; spotQ[ s * 3 + 2 ] = qz; }
				spotOf[ i ] = s;

			}

			// Each triangle's face normal, and its angle at each corner
			const corners = tris - tris % 3, cornerSpot = new Int32Array( corners ).fill( - 1 ), cornerF = new Float32Array( corners * 4 );
			for ( let t = 0; t < corners; t += 3 ) {

				const i0 = idx ? idx[ t ] : t, i1 = idx ? idx[ t + 1 ] : t + 1, i2 = idx ? idx[ t + 2 ] : t + 2;
				const x0 = P[ i0 * 3 ], y0 = P[ i0 * 3 + 1 ], z0 = P[ i0 * 3 + 2 ];
				const x1 = P[ i1 * 3 ], y1 = P[ i1 * 3 + 1 ], z1 = P[ i1 * 3 + 2 ];
				const x2 = P[ i2 * 3 ], y2 = P[ i2 * 3 + 1 ], z2 = P[ i2 * 3 + 2 ];
				const ax = x1 - x0, ay = y1 - y0, az = z1 - z0, bx = x2 - x0, by = y2 - y0, bz = z2 - z0, cx = x2 - x1, cy = y2 - y1, cz = z2 - z1;
				let fx = ay * bz - az * by, fy = az * bx - ax * bz, fz = ax * by - ay * bx;
				const fl = Math.sqrt( fx * fx + fy * fy + fz * fz );
				if ( fl < 1e-12 ) continue; // (a sliver)
				fx /= fl; fy /= fl; fz /= fl;
				// (facing the way its vertices' normals say, whichever way round it was wound)
				const dx = N[ i0 * 3 ] + N[ i1 * 3 ] + N[ i2 * 3 ], dy = N[ i0 * 3 + 1 ] + N[ i1 * 3 + 1 ] + N[ i2 * 3 + 1 ], dz = N[ i0 * 3 + 2 ] + N[ i1 * 3 + 2 ] + N[ i2 * 3 + 2 ];
				if ( fx * dx + fy * dy + fz * dz < 0 ) { fx = - fx; fy = - fy; fz = - fz; }
				// (the angles from the edges' lengths: a = |01|, b = |02|, c = |12|)
				const la = Math.sqrt( ax * ax + ay * ay + az * az ), lb = Math.sqrt( bx * bx + by * by + bz * bz ), lc = Math.sqrt( cx * cx + cy * cy + cz * cz );
				const A0 = angle( ( ax * bx + ay * by + az * bz ) / ( la * lb || 1 ) );
				const A1 = angle( - ( ax * cx + ay * cy + az * cz ) / ( la * lc || 1 ) );
				const A2 = Math.max( 0, Math.PI - A0 - A1 );
				const I = [ i0, i1, i2 ], A = [ A0, A1, A2 ];
				for ( let c = 0; c < 3; c ++ ) {

					const k = t + c; cornerSpot[ k ] = spotOf[ I[ c ] ];
					cornerF[ k * 4 ] = fx; cornerF[ k * 4 + 1 ] = fy; cornerF[ k * 4 + 2 ] = fz; cornerF[ k * 4 + 3 ] = A[ c ];

				}

			}

			// The corners grouped by spot (counted, then laid out one spot after another)
			const start = new Int32Array( spots + 1 );
			for ( let k = 0; k < corners; k ++ ) if ( cornerSpot[ k ] !== - 1 ) start[ cornerSpot[ k ] + 1 ] ++;
			for ( let s = 0; s < spots; s ++ ) start[ s + 1 ] += start[ s ];
			const fill = start.slice( 0, spots ), order = new Int32Array( start[ spots ] );
			for ( let k = 0; k < corners; k ++ ) if ( cornerSpot[ k ] !== - 1 ) order[ fill[ cornerSpot[ k ] ] ++ ] = k;

			// Each vertex: the faces at its spot, weighted by their angle there; but not faces facing well away from its
			// own normal (the far side of something thin)
			const out = new Float32Array( n * 3 );
			for ( let i = 0; i < n; i ++ ) {

				const x = N[ i * 3 ], y = N[ i * 3 + 1 ], z = N[ i * 3 + 2 ], s = spotOf[ i ];
				let sx = 0, sy = 0, sz = 0;
				for ( let j = start[ s ], e = start[ s + 1 ]; j < e; j ++ ) {

					const k = order[ j ] * 4, fx = cornerF[ k ], fy = cornerF[ k + 1 ], fz = cornerF[ k + 2 ], w = cornerF[ k + 3 ];
					if ( x * fx + y * fy + z * fz < - 0.5 ) continue;
					// (two triangles of one square face each bring their own share of its corner's angle: together, the whole)
					sx += fx * w; sy += fy * w; sz += fz * w;

				}

				const l = Math.sqrt( sx * sx + sy * sy + sz * sz );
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
			// drawn as its twin with smoothed normals (put back after: see renderOutline). Not when its material says
			// smooth: false (boxes laid end to end: a smoothed end pushes its line up past the next box's top)
			const mats = Array.isArray( object.material ) ? object.material : [ object.material ];
			if ( ! mats.some( m => m.userData.outlineParameters?.smooth === false ) ) {

				swapped.set( object, object.geometry );
				object.geometry = smoothNormals( object.geometry );

			}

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
